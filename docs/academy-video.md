# Publish a protected Academy recording

Paid recordings use the classroom's **Watch recording** link. The protected demo uses the reserved ID `demo` and its own link in the classroom. It uses the same access and watermark rules as a protected recording. The original player preview is separate.

## Prepare the video

Upload the HLS output to a dedicated, private Azure Blob container. Disable anonymous access and keep source files in a separate private container. For each published lesson, use its catalogue ID as the directory and name the entry playlist `master.m3u8`.

```text
academy-recordings/
  lesson-001/
    master.m3u8
    video/
      index.m3u8
      init.mp4
      segment-1.m4s
    audio/
      en.m3u8
      kn.m3u8
```

For a single-rendition pilot, the following creates a playable HLS entry playlist and segments in the same directory. Create `lesson-001` first. Use a production encoder and adaptive renditions for the wider roll-out.

```powershell
ffmpeg -i lesson.mp4 -c:v libx264 -pix_fmt yuv420p -flags +cgop -sc_threshold 0 -force_key_frames "expr:gte(t,n_forced*4)" -c:a aac -hls_time 4 -hls_playlist_type vod -hls_flags independent_segments -hls_segment_filename "lesson-001/segment-%04d.ts" "lesson-001/master.m3u8"
```

Use relative paths for the variant, alternate audio, captions and segments. The server rewrites those paths to the lesson's protected route. Allowed file formats are `.m3u8`, `.m4s`, `.mp4`, `.ts`, `.aac`, and `.vtt`. The stream does not accept external assets, HLS variable substitution, or content steering.

## Configure Workspace

Set these values in the Workspace server configuration and keep them out of browser variables and source control.

| Setting | Value |
| --- | --- |
| `ACADEMY_VIDEO_BLOB_URL` | HTTPS Azure Blob **container** URL with a read-only container SAS (`sr=c`, `sp=r`). Prefer a user-delegation SAS with a planned expiry and rotation. |
| `ACADEMY_VIDEO_SIGNING_KEY` | 32 random bytes encoded as 64 hexadecimal characters. Generate with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep it stable across app instances. |
| `ACADEMY_VIDEO_LESSONS` | Comma-separated catalogue IDs to publish, such as `lesson-001`. |

The server issues a five-minute HttpOnly grant scoped to the lesson's media route and current sign-in cookie. The player renews it after four minutes by rechecking current Academy access. The browser sees Workspace media URLs and masked watermark text. The masked email and phone appear together for five seconds every 15 seconds of video time. The phone uses a verified number when available, with the signup contact number as a fallback. Recordings follow the same schedule when resumed or sought. It never receives the Azure SAS.

The watermark reference is stable per account and lesson for a given signing key. To verify a suspected account, use the same key and HMAC-SHA256 over the UTF-8 JSON array `["viewer", "<account-id>", "<lesson-id>"]`. The reference is `BM-` followed by the first twelve uppercase hexadecimal digits. Keep historical keys in secure custody if you need to match older recordings after key rotation.

## Verify before publication

1. Open the lesson outline from an enrolled account. Play, seek, switch alternate audio if packaged, and check watermarks in full screen and at a small viewport.
2. Open the lesson from an account without Academy access. Check that the playback page and media paths require authorization.
3. Copy a media URL into a separate browser session and confirm it fails without a valid grant. Check grant renewal and expiry.
4. Confirm Azure denies anonymous access to the source and HLS assets. Validate SAS expiry and rotate it before it expires.

This stage protects access and deters sharing. Authorized playback still receives usable media segments. DRM and device-level screen capture protection require a separate integration.
