import { useEffect, useState } from "react";

/**
 * Downloads a model file with a real byte-based progress value (0 to 100).
 * drei's useProgress counts files, so a single .glb would jump 0 -> 100.
 * Returns a blob URL to hand to useGLTF once the download is complete.
 * Pass null to wait: nothing is downloaded until a url is given.
 */
export function useModelDownload(url) {
  const [state, setState] = useState({
    progress: 0,
    blobUrl: null,
    error: null,
  });

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    let objectUrl = null;

    async function download() {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`Model request failed (${res.status})`);

        // Content-Length may be missing or compressed size; clamp to 99 until done
        const total = Number(res.headers.get("content-length")) || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        let lastProgressUpdate = -Infinity;

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.length;
          const now = performance.now();
          if (total && now - lastProgressUpdate >= 50) {
            lastProgressUpdate = now;
            const progress = Math.min(99, (loaded / total) * 100);
            setState((s) => ({ ...s, progress }));
          }
        }

        objectUrl = URL.createObjectURL(
          new Blob(chunks, { type: "model/gltf-binary" }),
        );
        setState({ progress: 100, blobUrl: objectUrl, error: null });
      } catch (error) {
        if (error.name !== "AbortError") {
          setState({ progress: 0, blobUrl: null, error });
        }
      }
    }

    download();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return state;
}
