//! Finding Node, which runs the bridge an agent starts to reach the crib's
//! tools, the way the person's own terminal would.

use std::collections::HashMap;
use std::path::PathBuf;

/// What Node is called on this system.
const NODE: &str = if cfg!(windows) { "node.exe" } else { "node" };

/// Node, on the `PATH` in `environment`, as the person's terminal would find
/// it. Every agent the app starts comes through `npx`, so it's there for any
/// computer that can run one.
pub fn find_node(environment: &HashMap<String, String>) -> Option<PathBuf> {
    // Windows doesn't mind how a variable's name is cased.
    let path = environment
        .iter()
        .find(|(name, _)| name.eq_ignore_ascii_case("PATH"))
        .map(|(_, value)| value)?;

    std::env::split_paths(path)
        .map(|folder| folder.join(NODE))
        .find(|candidate| candidate.is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn environment(path: &str) -> HashMap<String, String> {
        HashMap::from([("PATH".to_string(), path.to_string())])
    }

    #[test]
    fn finds_node_in_the_first_folder_that_has_it() {
        let root = std::env::temp_dir().join(format!("punktown-node-{}", std::process::id()));
        let (empty, first, second) = (root.join("empty"), root.join("first"), root.join("second"));

        for folder in [&empty, &first, &second] {
            std::fs::create_dir_all(folder).unwrap();
        }

        std::fs::write(first.join(NODE), "").unwrap();
        std::fs::write(second.join(NODE), "").unwrap();

        let path = std::env::join_paths([&empty, &first, &second]).unwrap();
        let found = find_node(&environment(&path.to_string_lossy()));

        std::fs::remove_dir_all(&root).unwrap();

        assert_eq!(found, Some(first.join(NODE)));
    }

    #[test]
    fn finds_nothing_without_node_on_the_path() {
        assert_eq!(find_node(&environment("")), None);
        assert_eq!(find_node(&HashMap::new()), None);
    }
}
