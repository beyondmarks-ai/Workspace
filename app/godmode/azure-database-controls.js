"use client";

import { useEffect, useState } from "react";

const endpoint = "/api/admin/database/compute";
const labels = {
  running: "Running", sleeping: "Paused", starting: "Starting…", pausing: "Pausing…",
  updating: "Updating…", unavailable: "Status unavailable"
};

export default function AzureDatabaseControls() {
  const [server, setServer] = useState(null);
  const [transition, setTransition] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(setServer)
      .catch(() => { if (!controller.signal.aborted) setError("Could not load Azure server status."); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!transition) return;
    const controller = new AbortController();
    let timer;
    let attempts = 0;
    async function poll() {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const next = await response.json();
        if (controller.signal.aborted) return;
        setServer(next);
        if (next.compute === transition) { setTransition(""); return; }
      } catch {
        if (controller.signal.aborted) return;
      }
      if (++attempts < 24) timer = setTimeout(poll, 5000);
      else { setTransition(""); setError("Azure is still working. Refresh to check the latest status."); }
    }
    timer = setTimeout(poll, 5000);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [transition]);

  async function change(action) {
    if (busy || transition) return;
    if (action === "pause" && !window.confirm("Pause the shared server? Every student database will disconnect until the server resumes.")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, action ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action })
      } : { cache: "no-store" });
      const next = await response.json();
      if (!response.ok) throw new Error(next.error || "Azure server status is unavailable.");
      setServer(next);
      if (next.compute === "pausing") setTransition("sleeping");
      if (next.compute === "starting") setTransition("running");
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  const status = transition ? transition === "sleeping" ? "pausing" : "starting" : server?.compute;
  return <section className="admin-card" aria-labelledby="academy-postgres-title">
    <div className="admin-card-heading">
      <div><h2 id="academy-postgres-title">Shared Azure PostgreSQL</h2><p>Pausing stops compute billing for the server. Disk charges continue. Azure restarts a stopped server after seven days.</p></div>
      <strong className={status === "running" ? "gm-status gm-status-paid" : "gm-status"} role="status">
        {server?.configured ? labels[status] || "Status unavailable" : server ? "Setup pending" : "Checking status…"}
      </strong>
    </div>
    <div className="admin-actions">
      <button type="button" disabled={busy || Boolean(transition)} onClick={() => change()}>Refresh status</button>
      {server?.configured && (status === "running" || status === "sleeping") && <button
        type="button" disabled={busy || Boolean(transition)} onClick={() => change(status === "running" ? "pause" : "resume")}
      >{status === "running" ? "Pause shared server" : "Resume shared server"}</button>}
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
  </section>;
}
