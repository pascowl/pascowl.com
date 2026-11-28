use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_MARKDOWN_BYTES: usize = 250_000;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NoteGitStatus {
    changed: bool,
    summary: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MarkdownUpdate {
    path: String,
    content: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MoveResult {
    path: String,
    affected_paths: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TrashResult {
    destination: String,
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
    if !root.join("Content").is_dir() {
        return Err("The selected repository does not contain a content folder.".to_string());
    }
    Ok(root)
}

fn resolve_markdown_path(root: &Path, path: &str) -> Result<PathBuf, String> {
    if !path.starts_with("Content/")
        || !path.ends_with(".md")
        || path.contains('\\')
        || path.contains('\0')
    {
        return Err("Only Markdown files under Content/ can be opened or saved.".to_string());
    }
    if path
        .split('/')
        .any(|part| part.is_empty() || part == "." || part == ".." || part.contains(':'))
    {
        return Err("The Markdown path is invalid.".to_string());
    }

    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let file = root
        .join(path)
        .canonicalize()
        .map_err(|error| format!("Could not open this Markdown file: {error}"))?;
    if !file.starts_with(&content_root) || !file.is_file() {
        return Err("The Markdown file must be inside Content/.".to_string());
    }
    Ok(file)
}

fn valid_move_destination(path: &str) -> bool {
    path.starts_with("Content/")
        && path.ends_with(".md")
        && path.len() <= 240
        && !path.contains('\\')
        && !path.contains('\0')
        && path.split('/').all(|part| {
            !part.is_empty()
                && part != "."
                && part != ".."
                && part
                    .chars()
                    .all(|character| character.is_alphanumeric() || "_. -,&".contains(character))
        })
}

fn resolve_markdown_save_path(root: &Path, path: &str) -> Result<PathBuf, String> {
    if !path.starts_with("Content/")
        || !path.ends_with(".md")
        || path.contains('\\')
        || path.contains('\0')
    {
        return Err("Only Markdown files under Content/ can be saved.".to_string());
    }
    if path
        .split('/')
        .any(|part| part.is_empty() || part == "." || part == ".." || part.contains(':'))
    {
        return Err("The Markdown path is invalid.".to_string());
    }

    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let requested = root.join(path);
    let parent = requested
        .parent()
        .ok_or_else(|| "The Markdown path is invalid.".to_string())?
        .canonicalize()
        .map_err(|error| format!("Could not open the Markdown folder: {error}"))?;
    if !parent.starts_with(&content_root) {
        return Err("The Markdown file must be inside Content/.".to_string());
    }

    let file_name = requested
        .file_name()
        .ok_or_else(|| "The Markdown path is invalid.".to_string())?;
    let file = parent.join(file_name);
    match fs::symlink_metadata(&file) {
        Ok(_) => {
            let canonical_file = file
                .canonicalize()
                .map_err(|error| format!("Could not resolve this Markdown file: {error}"))?;
            if !canonical_file.starts_with(&content_root) || !canonical_file.is_file() {
                return Err("The Markdown file must be inside Content/.".to_string());
            }
            Ok(canonical_file)
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(file),
        Err(error) => Err(format!("Could not inspect this Markdown file: {error}")),
    }
}

fn valid_move_folder(path: &str) -> bool {
    path.starts_with("Content/")
        && path.len() <= 240
        && !path.contains('\\')
        && !path.contains('\0')
        && path.split('/').all(|part| {
            !part.is_empty()
                && part != "."
                && part != ".."
                && part
                    .chars()
                    .all(|character| character.is_alphanumeric() || "_. -,&".contains(character))
        })
}

fn collect_content_paths(
    root: &Path,
    directory: &Path,
    paths: &mut Vec<String>,
) -> Result<(), String> {
    let entries = fs::read_dir(directory)
        .map_err(|error| format!("Could not read the content folder: {error}"))?;
    for entry in entries {
        let entry = entry.map_err(|error| format!("Could not inspect a content entry: {error}"))?;
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Could not inspect a content entry: {error}"))?;
        let path = entry.path();
        if file_type.is_dir() {
            paths.push(
                path.strip_prefix(root)
                    .map_err(|error| format!("Could not resolve a content folder: {error}"))?
                    .to_string_lossy()
                    .replace('\\', "/"),
            );
            collect_content_paths(root, &path, paths)?;
        } else if file_type.is_file()
            && path.extension().and_then(|value| value.to_str()) == Some("md")
        {
            paths.push(
                path.strip_prefix(root)
                    .map_err(|error| format!("Could not resolve a Markdown file: {error}"))?
                    .to_string_lossy()
                    .replace('\\', "/"),
            );
        }
    }
    Ok(())
}

fn collect_content_files(
    root: &Path,
    directory: &Path,
    paths: &mut Vec<String>,
) -> Result<(), String> {
    let entries = fs::read_dir(directory)
        .map_err(|error| format!("Could not read the content folder: {error}"))?;
    for entry in entries {
        let entry = entry.map_err(|error| format!("Could not inspect a content entry: {error}"))?;
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Could not inspect a content entry: {error}"))?;
        let path = entry.path();
        if file_type.is_dir() {
            collect_content_files(root, &path, paths)?;
        } else if file_type.is_file() || file_type.is_symlink() {
            paths.push(
                path.strip_prefix(root)
                    .map_err(|error| format!("Could not resolve a content file: {error}"))?
                    .to_string_lossy()
                    .replace('\\', "/"),
            );
        }
    }
    Ok(())
}

fn valid_commit_path(path: &str) -> bool {
    (path.starts_with("Content/") || path.starts_with("trash/"))
        && path.len() <= 320
        && !path.contains('\\')
        && !path.contains('\0')
        && path.split('/').all(|part| {
            !part.is_empty()
                && part != "."
                && part != ".."
                && part
                    .chars()
                    .all(|character| character.is_alphanumeric() || "_. -,&".contains(character))
        })
}

fn write_link_updates(
    root: &Path,
    updates: &[MarkdownUpdate],
) -> Result<Vec<(PathBuf, String)>, String> {
    let mut seen = HashSet::new();
    let mut backups = Vec::with_capacity(updates.len());
    for update in updates {
        if !seen.insert(update.path.as_str()) {
            return Err("The move contains duplicate link updates.".to_string());
        }
        if update.content.len() > MAX_MARKDOWN_BYTES {
            return Err(
                "A linked Markdown file is larger than the 250 KB editor limit.".to_string(),
            );
        }
        let file = resolve_markdown_path(root, &update.path)?;
        let original = fs::read_to_string(&file).map_err(|error| {
            format!(
                "Could not read linked Markdown file {}: {error}",
                update.path
            )
        })?;
        backups.push((file, original));
    }

    for (index, update) in updates.iter().enumerate() {
        if let Err(error) = fs::write(&backups[index].0, &update.content) {
            let mut rollback_error = None;
            for (file, original) in backups.iter().take(index + 1) {
                if let Err(restore_error) = fs::write(file, original) {
                    rollback_error = Some(restore_error.to_string());
                    break;
                }
            }
            return Err(match rollback_error {
                Some(restore_error) => format!(
                    "Could not update links: {error}. A previous link update could not be restored: {restore_error}"
                ),
                None => format!("Could not update links in Markdown: {error}"),
            });
        }
    }
    Ok(backups)
}

fn restore_link_updates(backups: &[(PathBuf, String)]) -> Result<(), String> {
    for (file, original) in backups {
        fs::write(file, original).map_err(|error| {
            format!("Could not restore a link update after the move failed: {error}")
        })?;
    }
    Ok(())
}

fn unique_paths(paths: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    paths
        .into_iter()
        .filter(|path| seen.insert(path.clone()))
        .collect()
}

#[tauri::command]
fn list_content_paths() -> Result<Vec<String>, String> {
    let root = repository_root()?
        .canonicalize()
        .map_err(|error| format!("Could not resolve the repository folder: {error}"))?;
    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let mut paths = vec!["Content".to_string()];
    collect_content_paths(&root, &content_root, &mut paths)?;
    paths.sort();
    Ok(paths)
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
    let file = resolve_markdown_save_path(&root, &path)?;
    fs::write(file, content)
        .map_err(|error| format!("Could not save this Markdown file: {error}"))?;
    Ok("Saved to the local repository.".to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn trash_markdown_file(path: String) -> Result<TrashResult, String> {
    let root = repository_root()?
        .canonicalize()
        .map_err(|error| format!("Could not resolve the repository folder: {error}"))?;
    let source = resolve_markdown_path(&root, &path)?;
    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let relative_path = source
        .strip_prefix(&content_root)
        .map_err(|error| format!("Could not resolve the note's content path: {error}"))?;

    let trash_root = root.join("trash");
    match fs::symlink_metadata(&trash_root) {
        Ok(metadata) if !metadata.is_dir() || metadata.file_type().is_symlink() => {
            return Err("The repository trash path must be a regular folder.".to_string());
        }
        Ok(_) => {}
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Could not inspect the Trash folder: {error}")),
    }
    fs::create_dir_all(&trash_root)
        .map_err(|error| format!("Could not create the Trash folder: {error}"))?;
    let trash_root = trash_root
        .canonicalize()
        .map_err(|error| format!("Could not resolve the Trash folder: {error}"))?;
    if !trash_root.starts_with(&root) {
        return Err("The Trash folder must remain inside this repository.".to_string());
    }
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| format!("Could not determine the current time: {error}"))?
        .as_millis()
        .to_string();
    let destination_parent = trash_root.join(&timestamp).join(
        relative_path
            .parent()
            .ok_or_else(|| "Could not resolve the note's original folder.".to_string())?,
    );
    fs::create_dir_all(&destination_parent)
        .map_err(|error| format!("Could not create the dated Trash folder: {error}"))?;
    let destination_parent = destination_parent
        .canonicalize()
        .map_err(|error| format!("Could not resolve the dated Trash folder: {error}"))?;
    if !destination_parent.starts_with(&trash_root) {
        return Err("The Trash destination must remain inside the Trash folder.".to_string());
    }
    let destination = destination_parent.join(
        relative_path
            .file_name()
            .ok_or_else(|| "Could not resolve the note's filename.".to_string())?,
    );
    if destination.exists() {
        return Err("A file already exists at the Trash destination.".to_string());
    }
    fs::rename(&source, &destination)
        .map_err(|error| format!("Could not move this note to Trash: {error}"))?;
    let destination = destination
        .strip_prefix(&root)
        .map_err(|error| format!("Could not resolve the trashed note path: {error}"))?
        .to_string_lossy()
        .replace('\\', "/");
    Ok(TrashResult { destination })
}

#[tauri::command]
fn move_markdown_file_inner(
    path: String,
    destination: String,
    link_updates: Vec<MarkdownUpdate>,
) -> Result<MoveResult, String> {
    if !valid_move_destination(&destination) {
        return Err("Choose a Markdown destination inside Content/.".to_string());
    }

    let root = repository_root()?
        .canonicalize()
        .map_err(|error| format!("Could not resolve the repository folder: {error}"))?;
    let source = resolve_markdown_path(&root, &path)?;
    let destination_parent = Path::new(&destination)
        .parent()
        .ok_or_else(|| "Choose a destination folder inside Content/.".to_string())?;
    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let destination_parent = root
        .join(destination_parent)
        .canonicalize()
        .map_err(|error| format!("The destination folder must already exist: {error}"))?;
    if !destination_parent.starts_with(&content_root) || !destination_parent.is_dir() {
        return Err("The destination folder must be inside Content/.".to_string());
    }

    let filename = destination
        .rsplit('/')
        .next()
        .ok_or_else(|| "The destination filename is invalid.".to_string())?;
    let target = destination_parent.join(filename);
    if target == source {
        return Err("Choose a different destination folder.".to_string());
    }
    match fs::symlink_metadata(&target) {
        Ok(_) => return Err("A file already exists at that destination.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Could not inspect the destination: {error}")),
    }

    let backups = write_link_updates(&root, &link_updates)?;
    if let Err(error) = fs::rename(&source, &target) {
        return match restore_link_updates(&backups) {
            Ok(()) => Err(format!("Could not move this Markdown file: {error}")),
            Err(restore_error) => Err(format!(
                "Could not move this Markdown file: {error}. {restore_error}"
            )),
        };
    }

    let mut affected_paths: Vec<String> = link_updates
        .iter()
        .map(|update| update.path.clone())
        .collect();
    affected_paths.push(path);
    affected_paths.push(destination.clone());
    Ok(MoveResult {
        path: destination,
        affected_paths: unique_paths(affected_paths),
    })
}

#[tauri::command(rename_all = "camelCase")]
fn move_markdown_file(
    path: String,
    destination: String,
    link_updates: Vec<MarkdownUpdate>,
) -> Result<MoveResult, String> {
    move_markdown_file_inner(path, destination, link_updates)
}

#[tauri::command(rename_all = "camelCase")]
fn move_markdown_folder(
    path: String,
    destination: String,
    link_updates: Vec<MarkdownUpdate>,
) -> Result<MoveResult, String> {
    if !path.ends_with("/_index.md") || !valid_move_folder(&destination) {
        return Err("Only a content folder with an _index.md file can be moved.".to_string());
    }

    let root = repository_root()?
        .canonicalize()
        .map_err(|error| format!("Could not resolve the repository folder: {error}"))?;
    let source_index = resolve_markdown_path(&root, &path)?;
    let source_folder = source_index
        .parent()
        .ok_or_else(|| "The current folder could not be resolved.".to_string())?;
    let content_root = root
        .join("Content")
        .canonicalize()
        .map_err(|error| format!("Could not open the content folder: {error}"))?;
    let destination_parent = Path::new(&destination)
        .parent()
        .ok_or_else(|| "Choose a destination parent folder inside Content/.".to_string())?;
    let destination_parent = root
        .join(destination_parent)
        .canonicalize()
        .map_err(|error| format!("The destination folder must already exist: {error}"))?;
    if !destination_parent.starts_with(&content_root) || !destination_parent.is_dir() {
        return Err("The destination folder must be inside Content/.".to_string());
    }

    let folder_name = destination
        .rsplit('/')
        .next()
        .ok_or_else(|| "The destination folder name is invalid.".to_string())?;
    let target = destination_parent.join(folder_name);
    if target == source_folder || target.starts_with(source_folder) {
        return Err("A folder cannot be moved into itself or one of its subfolders.".to_string());
    }
    match fs::symlink_metadata(&target) {
        Ok(_) => return Err("A folder already exists at that destination.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Could not inspect the destination: {error}")),
    }

    let mut existing_paths = Vec::new();
    collect_content_files(&root, &content_root, &mut existing_paths)?;
    let source_prefix = source_folder
        .strip_prefix(&root)
        .map_err(|error| format!("Could not resolve the current folder: {error}"))?
        .to_string_lossy()
        .replace('\\', "/");
    let mut affected_paths: Vec<String> = existing_paths
        .into_iter()
        .filter(|item| item.starts_with(&format!("{source_prefix}/")))
        .collect();
    let target_prefix = destination.trim_end_matches('/');
    let moved_paths: Vec<String> = affected_paths
        .iter()
        .map(|item| format!("{target_prefix}{}", &item[source_prefix.len()..]))
        .collect();
    if affected_paths.len() + moved_paths.len() + link_updates.len() > 1_000
        || affected_paths
            .iter()
            .chain(moved_paths.iter())
            .any(|item| !valid_commit_path(item))
    {
        return Err(
            "This folder contains unsupported paths or too many files to move.".to_string(),
        );
    }
    let backups = write_link_updates(&root, &link_updates)?;
    if let Err(error) = fs::rename(source_folder, &target) {
        return match restore_link_updates(&backups) {
            Ok(()) => Err(format!("Could not move this content folder: {error}")),
            Err(restore_error) => Err(format!(
                "Could not move this content folder: {error}. {restore_error}"
            )),
        };
    }

    affected_paths.extend(moved_paths);
    affected_paths.extend(link_updates.iter().map(|update| update.path.clone()));
    Ok(MoveResult {
        path: format!("{target_prefix}/_index.md"),
        affected_paths: unique_paths(affected_paths),
    })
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
fn commit_markdown(path: String, message: String, paths: Vec<String>) -> Result<String, String> {
    let message = message.trim();
    if message.is_empty() || message.len() > 160 {
        return Err("Enter a commit message between 1 and 160 bytes.".to_string());
    }
    if !valid_commit_path(&path)
        || paths.is_empty()
        || paths.len() > 1_000
        || paths.iter().any(|path| !valid_commit_path(path))
    {
        return Err("The commit contains an invalid content path list.".to_string());
    }
    let root = repository_root()?;
    let paths = unique_paths(paths);
    let mut add_args = vec!["add".to_string(), "--all".to_string(), "--".to_string()];
    add_args.extend(paths.clone());
    git_result(run_git(&root, &add_args)?)?;
    let mut commit_args = vec![
        "commit".to_string(),
        "--only".to_string(),
        "-m".to_string(),
        message.to_string(),
        "--".to_string(),
    ];
    commit_args.extend(paths);
    git_result(run_git(&root, &commit_args)?)?;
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
            list_content_paths,
            read_markdown,
            save_markdown,
            trash_markdown_file,
            move_markdown_file,
            move_markdown_folder,
            note_git_status,
            commit_markdown,
            push_changes
        ])
        .run(tauri::generate_context!())
        .expect("error while running JPR");
}
