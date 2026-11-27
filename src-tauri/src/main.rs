use serde::Serialize;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

const MAX_MARKDOWN_BYTES: usize = 250_000;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NoteGitStatus {
    changed: bool,
    summary: String,
}

fn repository_root() -> Result<PathBuf, String> {
    let start = std::env::var_os("PASCOWL_REPO_ROOT")
        .map(PathBuf::from)
        .map(Ok)
        .unwrap_or_else(std::env::current_dir)
        .map_err(|error| format!("Could not find the repository folder: {error}"))?;

    let output = Command::new("git")
        .current_dir(&start)
        .args(["rev-parse", "--show-toplevel"])
        .output()
        .map_err(|error| format!("Could not start Git: {error}"))?;
    if !output.status.success() {
        return Err("Launch the desktop app from a Pascowl Git repository.".to_string());
    }

    let root = PathBuf::from(String::from_utf8_lossy(&output.stdout).trim());
    if !root.join("content").is_dir() {
        return Err("The selected repository does not contain a content folder.".to_string());
    }
    Ok(root)
}

fn resolve_markdown_path(root: &Path, path: &str) -> Result<PathBuf, String> {
    if !path.starts_with("content/")
        || !path.ends_with(".md")
        || path.contains('\\')
        || path.contains('\0')
    {
        return Err("Only Markdown files under content/ can be opened or saved.".to_string());
    }
    if path
        .split('/')
        .any(|part| part.is_empty() || part == "." || part == ".." || part.contains(':'))
    {
        return Err("The Markdown path is invalid.".to_string());
    }

    let content_root = root
        .join("content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let file = root
        .join(path)
        .canonicalize()
        .map_err(|error| format!("Could not open this Markdown file: {error}"))?;
    if !file.starts_with(&content_root) || !file.is_file() {
        return Err("The Markdown file must be inside content/.".to_string());
    }
    Ok(file)
}

fn read_note(path: String) -> Result<String, String> {
    let root = repository_root()?;
    let file = resolve_markdown_path(&root, &path)?;
    let metadata = fs::metadata(&file)
        .map_err(|error| format!("Could not inspect this Markdown file: {error}"))?;
    if metadata.len() > MAX_MARKDOWN_BYTES as u64 {
        return Err("This note is larger than the 250 KB editor limit.".to_string());
    }
    fs::read_to_string(file).map_err(|error| format!("Could not read this Markdown file: {error}"))
}

#[tauri::command]
fn read_markdown(path: String) -> Result<String, String> {
    read_note(path)
}

#[tauri::command]
fn save_markdown(path: String, content: String) -> Result<String, String> {
    if content.len() > MAX_MARKDOWN_BYTES {
        return Err("This note is larger than the 250 KB editor limit.".to_string());
    }
    let root = repository_root()?;
    let file = resolve_markdown_path(&root, &path)?;
    fs::write(file, content)
        .map_err(|error| format!("Could not save this Markdown file: {error}"))?;
    Ok("Saved to the local repository.".to_string())
}

fn run_git<I, S>(root: &Path, args: I) -> Result<Output, String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<OsStr>,
{
    Command::new("git")
        .current_dir(root)
        .args(args)
        .output()
        .map_err(|error| format!("Could not start Git: {error}"))
}

fn git_result(output: Output) -> Result<String, String> {
    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if detail.is_empty() {
            "Git could not complete the requested operation.".to_string()
        } else {
            detail
        });
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[tauri::command]
fn note_git_status(path: String) -> Result<NoteGitStatus, String> {
    let root = repository_root()?;
    let _file = resolve_markdown_path(&root, &path)?;
    let status = git_result(run_git(&root, ["status", "--short", "--", path.as_str()])?)?;
    Ok(NoteGitStatus {
        changed: !status.is_empty(),
        summary: if status.is_empty() {
            "Current note is clean".to_string()
        } else {
            "Current note has uncommitted changes".to_string()
        },
    })
}

#[tauri::command]
fn commit_markdown(path: String, message: String) -> Result<String, String> {
    let message = message.trim();
    if message.is_empty() || message.len() > 160 {
        return Err("Enter a commit message between 1 and 160 bytes.".to_string());
    }
    let root = repository_root()?;
    let _file = resolve_markdown_path(&root, &path)?;
    git_result(run_git(&root, ["add", "--", path.as_str()])?)?;
    git_result(run_git(
        &root,
        ["commit", "--only", "-m", message, "--", path.as_str()],
    )?)?;
    git_result(run_git(&root, ["rev-parse", "--short", "HEAD"])?)
}

#[tauri::command]
fn push_changes() -> Result<String, String> {
    let root = repository_root()?;
    let output = git_result(run_git(&root, ["push"])?)?;
    Ok(if output.is_empty() {
        "Push completed.".to_string()
    } else {
        output
    })
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            read_markdown,
            save_markdown,
            note_git_status,
            commit_markdown,
            push_changes
        ])
        .run(tauri::generate_context!())
        .expect("error while running Pascowl Notes");
}
