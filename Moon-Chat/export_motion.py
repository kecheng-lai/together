"""Build this portrait with the shared Moon-motion exporter."""
from pathlib import Path
from runpy import run_path

if __name__ == '__main__':
    root = Path(__file__).resolve().parent
    build = run_path(str(root.parent / 'Moon-motion' / 'build_motion.py'))
    build['main'](root)
