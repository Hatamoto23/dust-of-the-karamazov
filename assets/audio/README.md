# Audio assets

The five supplied music tracks are bundled in `music/`. Use only audio you
have permission to use and retain any attribution required by its license.

Place audio you have permission to use under this directory, for example in a
`music/`, `ambient/`, or `sfx/` subdirectory. Set the corresponding path in
`src/audio/manifest.js` relative to the project root. Supported extensions are
MP3, OGG, WAV, M4A and AAC, subject to browser codec support.

Music entries accept `src`, `loop` and an optional `fallback` state. The
`timing` object controls crossfades, boundary settling and ducking. Ambient
and SFX entries are ID-to-path mappings. Keep unused music paths set to `null`.
No network audio is downloaded.
