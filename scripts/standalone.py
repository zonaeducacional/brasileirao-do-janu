from base64 import b64encode
from pathlib import Path
import json

web = Path("web")
html = (web / "index.html").read_text()
css = (web / "style.css").read_text()
html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
banner = b64encode((web / "ba-vi.gif").read_bytes()).decode()
html = html.replace('src="ba-vi.gif"', f'src="data:image/gif;base64,{banner}"')
audio = {
    clip.stem: "data:audio/mpeg;base64," + b64encode(clip.read_bytes()).decode()
    for clip in sorted((web / "audio").glob("*.mp3"))
}
scripts = [f"globalThis.embeddedAudio={json.dumps(audio)};"]
for script in ("league.js", "game.js"):
    html = html.replace(f'<script src="{script}" defer></script>', "")
    scripts.append((web / script).read_text())
html = html.replace("</body>", "<script>" + "\n".join(scripts) + "</script></body>")
Path("dist/brasileirao-ddo-janu.html").write_text(html)
# Keep the existing local URL so browsers can recover careers tied to that file.
Path("dist/jogar-ba-vi.html").write_text(html)
