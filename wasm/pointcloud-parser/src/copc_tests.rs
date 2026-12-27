use super::*;

#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss
)]
#[path = "copc_fixture.rs"]
mod fixture;

const ALL: [f64; 0] = [];

fn file(levels: i32, grid: u32, paged: i32) -> Vec<u8> {
    let mut out = std::io::Cursor::new(Vec::new());
    fixture::write(&mut out, levels, grid, paged, 2);
    out.into_inner()
}

fn head_of(data: &[u8]) -> Vec<u8> {
    let end = u32::from_le_bytes(data[96..100].try_into().unwrap()) as usize;
    data[..end].to_vec()
}

fn open(data: &[u8]) -> CopcTree {
    let mut tree = CopcTree::open(head_of(data), data.len() as u64).unwrap();
    let page = tree.plan.root_page;
    read(&mut tree, data, page);
    tree
}

fn read(tree: &mut CopcTree, data: &[u8], [at, size]: [u64; 2]) {
    let (at, size) = (at as usize, size as usize);
    tree.read_page(at as u64, &data[at..at + size]).unwrap();
}

fn read_all(tree: &mut CopcTree, data: &[u8]) {
    while let Some(page) = tree.unread.values().next().copied() {
        read(tree, data, page);
    }
}

fn decode(tree: &CopcTree, data: &[u8], id: u32) -> LasPoints {
    let node = tree.nodes[id as usize];
    let at = node.offset as usize;
    parse_node(
        head_of(data),
        &data[at..at + node.size as usize],
        node.points,
        tree.plan.gps_offset,
    )
    .unwrap()
}

fn view<'a>(eye: [f64; 3], planes: &'a [f64]) -> View<'a> {
    View {
        eye,
        planes,
        pixels: 1_000.0,
    }
}

/// One point with all its attributes, to compare clouds in any order.
type Row = ([u32; 3], [u8; 3], u32, u32, u32);

fn rows(
    positions: &[f32],
    colors: &[u8],
    intensity: &[f32],
    classes: &[f32],
    gps: &[f32],
) -> Vec<Row> {
    let mut rows: Vec<Row> = positions
        .chunks_exact(3)
        .enumerate()
        .map(|(i, p)| {
            (
                [p[0].to_bits(), p[1].to_bits(), p[2].to_bits()],
                colors
                    .get(i * 3..i * 3 + 3)
                    .map_or([0; 3], |c| [c[0], c[1], c[2]]),
                intensity[i].to_bits(),
                classes[i].to_bits(),
                gps.get(i).map_or(0, |v| v.to_bits()),
            )
        })
        .collect();
    rows.sort_unstable();
    rows
}

/// Every node decoded alone holds exactly the points the whole-file decoder
/// reads, with every attribute.
fn assert_nodes_are_the_whole(data: &[u8]) {
    let mut tree = open(data);
    read_all(&mut tree, data);
    let whole = crate::lidar::parse_las(data.to_vec(), "f").unwrap();
    let scan = whole.scans[0].as_ref().unwrap();
    let mut order: Vec<u32> = (0..tree.nodes.len() as u32).collect();
    order.sort_by_key(|&id| tree.nodes[id as usize].offset);
    let mut at = 0;
    for id in order {
        let points = decode(&tree, data, id);
        let next = at + points.positions.len() / 3;
        let gps = if scan.gps_time.is_empty() || std::env::var("COPC_FILE").is_ok() {
            // The whole file subtracts its first time, a node the smallest.
            (&[] as &[f32], &[] as &[f32])
        } else {
            (&points.gps_time[..], &scan.gps_time[at..next])
        };
        let colors = scan.colors.get(at * 3..next * 3).unwrap_or(&[]);
        assert!(
            rows(
                &points.positions,
                if colors.is_empty() {
                    &[]
                } else {
                    &points.colors_high
                },
                &super::super::widen(points.intensity),
                &super::super::widen(points.classification),
                gps.0,
            ) == rows(
                &scan.positions[at * 3..next * 3],
                colors,
                &scan.intensity[at..next],
                &scan.classification[at..next],
                gps.1,
            )
        );
        at = next;
    }
    assert_eq!(at as u64, tree.plan.point_count);
}

#[test]
fn nodes_together_are_the_whole_file() {
    assert_nodes_are_the_whole(&file(4, 24, 2));
}

/// A node's points inside any descendant cell are one run, in child order.
#[test]
fn points_of_a_cell_are_one_run() {
    let data = file(3, 24, 9);
    let tree = open(&data);
    for id in 0..tree.nodes.len() as u32 {
        let key = tree.nodes[id as usize].key;
        let points = decode(&tree, &data, id).positions;
        for level in 1..4 {
            let (low, size) = tree.cube(key);
            let cells = f64::from(1u32 << level);
            let order: Vec<u32> = points
                .chunks_exact(3)
                .map(|p| {
                    let cell: [u32; 3] = std::array::from_fn(|axis| {
                        ((f64::from(p[axis]) - low[axis]) / size * cells).clamp(0.0, cells - 1.0)
                            as u32
                    });
                    (0..level).fold(0, |code, bit| {
                        (0..3).fold(code, |code, axis| {
                            code | (cell[axis] >> bit & 1) << (bit * 3 + axis as u32)
                        })
                    })
                })
                .collect();
            assert!(order.is_sorted());
        }
    }
}

#[test]
fn missing_children_are_told_from_absent_ones() {
    let data = file(3, 16, 2);
    let mut tree = open(&data);
    // Level 2 lies in pages not read yet.
    let all: Vec<u32> = (0..tree.nodes.len() as u32)
        .filter(|&id| tree.nodes[id as usize].points > 0)
        .collect();
    let states = |tree: &CopcTree, nodes: &[u32]| tree.node_children(nodes);
    let before = states(&tree, &all);
    assert!(before.contains(&-2));
    read_all(&mut tree, &data);
    let all: Vec<u32> = (0..tree.nodes.len() as u32)
        .filter(|&id| tree.nodes[id as usize].points > 0)
        .collect();
    let complete = states(&tree, &all);
    assert!(!complete.contains(&-2) && complete.contains(&-1));
    for (place, row) in complete.chunks_exact(9).enumerate() {
        let parent = tree.nodes[all[place] as usize].key;
        assert_eq!(row[0], parent[0]);
        for (child, &state) in (0..).zip(&row[1..]) {
            if state >= 0 {
                let key = tree.nodes[all[state as usize] as usize].key;
                assert_eq!(key, child_key(parent, child));
            }
        }
    }
    let root = tree.by_key[&[0; 4]];
    assert!(states(&tree, &[root])[1..].iter().all(|&state| state < 0));
}

#[test]
fn points_lie_in_their_node() {
    let data = file(3, 24, 9);
    let tree = open(&data);
    for id in 0..tree.nodes.len() as u32 {
        let (low, size) = tree.cube(tree.nodes[id as usize].key);
        for point in decode(&tree, &data, id).positions.chunks_exact(3) {
            for axis in 0..3 {
                let offset = f64::from(point[axis]) - low[axis];
                assert!((-0.01..=size + 0.01).contains(&offset));
            }
        }
    }
}

#[test]
fn a_far_view_needs_less_than_a_near_one() {
    let data = file(5, 16, 9);
    let tree = open(&data);
    let far = tree.choose(&view([0.0, 0.0, 200_000.0], &ALL), 1.0, 20_000);
    let near = tree.choose(&view([0.0, 0.0, 100.0], &ALL), 1.0, 20_000);
    assert!(!far.limited && near.limited);
    assert!(far.nodes.len() < near.nodes.len());
}

#[test]
fn a_selection_keeps_the_budget_and_the_parents() {
    let data = file(5, 16, 9);
    let tree = open(&data);
    for budget in [1, 1_000, 5_000, 30_000] {
        let chosen = tree.choose(&view([100.0, -50.0, 80.0], &ALL), 1.0, budget);
        let points: u64 = chosen
            .nodes
            .iter()
            .map(|&id| u64::from(tree.nodes[id as usize].points))
            .sum();
        assert!(points <= budget || chosen.nodes.len() == 1);
        assert!(chosen.limited);
        let keys: HashSet<Key> = chosen
            .nodes
            .iter()
            .map(|&id| tree.nodes[id as usize].key)
            .collect();
        assert_eq!(keys.len(), chosen.nodes.len());
        for [level, x, y, z] in keys.iter().copied().filter(|key| key[0] > 0) {
            assert!(keys.contains(&[level - 1, x >> 1, y >> 1, z >> 1]));
        }
    }
}

#[test]
fn nodes_out_of_view_are_left_out_beyond_the_overview() {
    let data = file(5, 16, 9);
    let tree = open(&data);
    // Only x >= 200.
    let planes = [1.0, 0.0, 0.0, -200.0];
    let chosen = tree.choose(&view([300.0, 0.0, 50.0], &planes), 0.001, 60_000);
    assert!(!chosen.limited);
    let deepest = |inside: bool| {
        chosen
            .nodes
            .iter()
            .map(|&id| tree.nodes[id as usize].key)
            .filter(|&key| {
                let (low, size) = tree.cube(key);
                (low[0] + size >= 200.0) == inside
            })
            .map(|key| key[0])
            .max()
            .unwrap()
    };
    assert_eq!(deepest(true), 4);
    assert!(deepest(false) < 4);
}

#[test]
fn hierarchy_pages_are_asked_for_when_a_view_reaches_them() {
    let data = file(4, 16, 2);
    let mut tree = open(&data);
    let near = view([0.0, 0.0, 0.0], &ALL);
    let first = tree.choose(&near, 0.001, 1_000_000);
    assert!(!first.pages.is_empty());
    let far = tree.choose(&view([0.0, 0.0, 1e9], &ALL), 1.0, 1_000_000);
    assert!(far.pages.is_empty());
    read_all(&mut tree, &data);
    let all = tree.choose(&near, 0.001, 1_000_000);
    assert!(all.pages.is_empty());
    assert_eq!(all.nodes.len(), tree.nodes.len());
}

#[test]
fn damaged_files_are_refused() {
    let data = file(2, 16, 9);
    let len = data.len() as u64;
    let patched = |at: usize, bytes: &[u8]| {
        let mut head = head_of(&data);
        head[at..at + bytes.len()].copy_from_slice(bytes);
        CopcTree::open(head, len).err().expect("must be refused")
    };
    patched(0, b"XXXX");
    patched(INFO_VLR + 2, b"nope");
    patched(INFO_BODY + 24, &f64::NAN.to_le_bytes());
    patched(INFO_BODY + 32, &0f64.to_le_bytes());
    patched(INFO_BODY + 40, &(len * 2).to_le_bytes());
    patched(INFO_BODY + 48, &u64::MAX.to_le_bytes());
    assert!(CopcTree::open(head_of(&data)[..400].to_vec(), len).is_err());

    let mut tree = open(&data);
    let entry = |key: [i32; 4], at: u64, size: i32, points: i32| {
        let mut bytes: Vec<u8> = key.iter().flat_map(|v| v.to_le_bytes()).collect();
        bytes.extend(at.to_le_bytes());
        bytes.extend(size.to_le_bytes());
        bytes.extend(points.to_le_bytes());
        bytes
    };
    assert!(tree.read_page(1, &entry([40, 0, 0, 0], 0, 0, 0)).is_err());
    assert!(tree.read_page(2, &entry([1, 2, 0, 0], 0, 0, 0)).is_err());
    assert!(tree.read_page(3, &entry([1, 0, 0, 0], len, 9, 5)).is_err());
    assert!(tree.read_page(4, &entry([1, 0, 0, 0], 0, 9, -2)).is_err());
    // A page that names itself is read once.
    tree.read_page(500, &entry([1, 1, 1, 1], 500, 32, -1))
        .unwrap();
    assert!(tree.unread.is_empty());
}

#[test]
fn damaged_nodes_are_errors() {
    let data = file(2, 16, 9);
    let tree = open(&data);
    let node = tree.nodes[0];
    let at = node.offset as usize;
    let body = &data[at..at + node.size as usize];
    let parse = |body: &[u8], points| parse_node(head_of(&data), body, points, None);
    assert!(parse(body, node.points).is_ok());
    assert!(parse(&body[..20], node.points).is_err());
    assert!(parse(&body[..body.len() / 2], node.points).is_err());
    let mut huge = body.to_vec();
    huge[40..44].fill(0xff);
    assert!(parse(&huge, node.points).is_err());
    assert!(parse(body, u32::MAX).is_err());
}

/// A real file, where one is at hand: `COPC_FILE=scan.copc.laz cargo test`.
#[test]
fn a_real_file_decodes_node_by_node() {
    let Ok(path) = std::env::var("COPC_FILE") else {
        return;
    };
    assert_nodes_are_the_whole(&std::fs::read(path).unwrap());
}
