"""Serves files in a local viz3d session for browser tests; not shipped.

Prints the viewer URL, then keeps the session open until stdin closes.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))
from viz3d import show

session = show(*sys.argv[1:], open_browser=False)
try:
    print(session.url, flush=True)
    sys.stdin.read()
finally:
    session.close()
