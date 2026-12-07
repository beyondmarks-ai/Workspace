"use client";

import { useEffect, useMemo, useState } from "react";
import AzureDatabaseControls from "./azure-database-controls";

export default function AdminConsole() {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState("");
  const [courseCredits, setCourseCredits] = useState(1000);
  const [error, setError] = useState("");
  const [gate, setGate] = useState(false);
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState("");
  const [expandedStudent, setExpandedStudent] = useState("");
  const [note, setNote] = useState("");
  const [polishing, setPolishing] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentDirection, setAdjustmentDirection] = useState("add");
  const [notificationTitle, setNotificationTitle] = useState("");
  const [notificationMessage, setNotificationMessage] = useState("");
  const [notificationPolishing, setNotificationPolishing] = useState(false);
  const [notifyAll, setNotifyAll] = useState(false);
  const [studentDetails, setStudentDetails] = useState({});
  const [detailsBusy, setDetailsBusy] = useState("");

  async function provisionDatabase(studentId) {
    if (actionBusy) return;
    setActionBusy(`database:${studentId}`);
    setError("");
    try {
      const response = await fetch("/api/admin/database", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Database setup failed.");
      await load();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setActionBusy("");
    }
  }

  async function load() {
    const response = await fetch("/api/admin");
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401) { setData(null); setGate(true); return; }
      throw new Error(result.error || "Admin access required.");
    }
    setData(result);
  }

  useEffect(() => { load().catch((reason) => setError(reason.message)); }, []);

  async function verifyAdmin(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify-admin", pin, code }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not unlock Godmode.");
      window.location.reload();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }

  async function verifyStudent(studentId) {
    await runAction(studentId, "verify-student");
  }

  async function logoutAdmin() {
    try {
      const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "logout-admin" }) });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {
      setError("Could not lock the dashboard. Try again.");
    }
  }

  async function polishComment() {
    setPolishing(true);
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "polish-comment", comment: note }) });
    const result = await response.json();
    if (response.ok) setNote(result.comment);
    else setError(result.error || "Could not polish comment.");
    setPolishing(false);
  }

  async function applyCreditAdjustment() {
    if (!selectedStudentIds.length || !adjustmentAmount) return;
    setActionBusy("bulk");
    setError("");
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "adjust-credits-bulk", studentIds: selectedStudentIds, delta: (adjustmentDirection === "add" ? 1 : -1) * Number(adjustmentAmount), note }) });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Credit adjustment failed.");
    else { await load(); setSelectedStudentIds([]); setAdjustmentAmount(""); }
    setActionBusy("");
  }

  async function sendNotification() {
    setActionBusy("notification");
    setError("");
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "send-notification", studentIds: selectedStudentIds, allStudents: notifyAll, title: notificationTitle, message: notificationMessage }) });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Notification could not be sent.");
    else { setNotificationTitle(""); setNotificationMessage(""); setNotifyAll(false); }
    setActionBusy("");
  }

  async function polishNotification() {
    setNotificationPolishing(true);
    setError("");
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "polish-comment", comment: notificationMessage }) });
    const result = await response.json();
    if (response.ok) setNotificationMessage(result.comment);
    else setError(result.error || "Could not polish notification.");
    setNotificationPolishing(false);
  }

  async function toggleStudentDetails(studentId) {
    if (expandedStudent === studentId) { setExpandedStudent(""); return; }
    setExpandedStudent(studentId);
    if (studentDetails[studentId]) return;
    setDetailsBusy(studentId);
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "student-usage", studentId }) });
    const result = await response.json();
    if (response.ok) setStudentDetails((current) => ({ ...current, [studentId]: result }));
    else setError(result.error || "Could not load student usage.");
    setDetailsBusy("");
  }

  async function removeMarketplacePurchase(studentId, itemId, name) {
    if (!window.confirm(`Remove ${name} access from this student?`)) return;
    setActionBusy(`remove-model:${studentId}:${itemId}`);
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "remove-marketplace-purchase", studentId, itemId }) });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Could not remove model access.");
    else { setStudentDetails((current) => ({ ...current, [studentId]: { ...current[studentId], purchases: result.purchases } })); await load(); }
    setActionBusy("");
  }

  async function runAction(studentId, action, delta) {
    if ((action === "revoke-student" || action === "delete-student") && !window.confirm(action === "delete-student" ? "Delete this student account permanently?" : "Revoke this student’s access?") ) return;
    setActionBusy(`${action}:${studentId}`);
    setError("");
    const response = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, studentId, delta, note, ...(action === "verify-student" ? { courseCredits } : {}) }) });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Admin action failed.");
    if (response.ok) await load();
    setActionBusy("");
  }

  const students = useMemo(() => (data?.users || []).filter((user) => user.role === "student" && JSON.stringify(user).toLowerCase().includes(query.toLowerCase())), [data, query]);

  if (gate || !data) return (
    <main className="admin-shell godmode-shell">
      <section className="admin-gate" aria-labelledby="godmode-title" aria-busy={!gate && !error}>
        <h1 id="godmode-title">Godmode</h1>
        {gate ? <>
          <p>Confirm your PIN and authenticator code to open the Academy dashboard.</p>
          <form onSubmit={verifyAdmin}>
            <label>PIN<input type="password" value={pin} onChange={event => setPin(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
            <label>Authenticator code<input value={code} onChange={event => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Verifying?" : "Unlock dashboard"}</button>
          </form>
        </> : <p role={error ? "alert" : "status"}>{error || "Checking your session?"}</p>}
        <a href="/dashboard">Back to dashboard</a>
      </section>
    </main>
  );

  return <main className="admin-shell godmode-shell">
    <header className="admin-header">
      <div><h1>Godmode</h1><p>Academy operations</p></div>
      <button className="admin-logout-button" type="button" onClick={logoutAdmin}>Lock dashboard</button>
    </header>
    <section className="admin-summary" aria-label="Student overview">
      <article><small>Students</small><strong>{data.summary.students.toLocaleString("en-IN")}</strong></article>
      <article><small>Awaiting approval</small><strong>{data.summary.pending.toLocaleString("en-IN")}</strong></article>
      <article><small>Total student credit balance</small><strong>{data.summary.credits.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></article>
    </section>
    <AzureDatabaseControls />
    {!!data.databaseRequests?.length && <section className="admin-card">
      <div className="admin-card-heading"><h2>Database requests</h2></div>
      {!data.postgresProvisioningReady && <p>Connect Azure PostgreSQL to provision student databases.</p>}
      <div className="admin-model-access">{data.databaseRequests.map(request => <div className="admin-model-access-row" key={request.studentId}>
        <div><strong>{request.name}</strong><small>{request.sizeMb < 1000 ? `${request.sizeMb} MB` : `${request.sizeMb / 1000} GB`} · {request.needsUpdate ? "Previous terms" : "2-day rental quoted"}</small></div>
        {request.provisioned ? <span>Provisioned</span> : request.needsUpdate ? <span>Awaiting updated request</span> :
          <button type="button" disabled={Boolean(actionBusy) || !data.postgresProvisioningReady} onClick={() => provisionDatabase(request.studentId)}>
            {actionBusy === `database:${request.studentId}` ? "Provisioning…" : "Provision 2-day pilot"}
          </button>}
      </div>)}</div>
    </section>}
    <section className="admin-card admin-students-card"><div className="admin-card-heading"><div><small>ACCESS CONTROL</small><h2>Student accounts</h2></div><div className="admin-card-tools"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search students" aria-label="Search students" /></div></div><div className="admin-course-tier"><label htmlFor="course-credit-tier">Course allowance</label><select id="course-credit-tier" value={courseCredits} onChange={(event) => setCourseCredits(Number(event.target.value))}><option value={1000}>Standard course - 1,000 credits</option><option value={2500}>Extended course - 2,500 credits</option></select><small>Granted once on first verification. Existing balances stay unchanged.</small></div><div className="admin-note-tools"><strong>{selectedStudentIds.length ? `${selectedStudentIds.length} student${selectedStudentIds.length > 1 ? "s" : ""} selected` : "Select students below"}</strong>{selectedStudentIds.length ? <><input value={adjustmentAmount} onChange={(event) => setAdjustmentAmount(event.target.value)} type="number" min="0.01" step="0.1" placeholder="Amount" /><select value={adjustmentDirection} onChange={(event) => setAdjustmentDirection(event.target.value)}><option value="add">Add credits</option><option value="remove">Remove credits</option></select><input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason for credit change" maxLength={500} /><button type="button" onClick={polishComment} disabled={polishing || !note.trim()}>{polishing ? "Polishing..." : "Polish with GPT-4.1"}</button><button type="button" onClick={applyCreditAdjustment} disabled={!!actionBusy || !adjustmentAmount || !note.trim()}>Save adjustment</button><button type="button" className="admin-cancel-button" onClick={() => setSelectedStudentIds([])}>Clear</button></> : <span>Use the checkboxes to select one or more students.</span>}</div><div className="admin-notification-tools"><div><strong>Send notification</strong><span>{notifyAll ? "All students" : `${selectedStudentIds.length} selected`}</span></div><input value={notificationTitle} onChange={(event) => setNotificationTitle(event.target.value)} placeholder="Notification title" maxLength={100} /><textarea value={notificationMessage} onChange={(event) => setNotificationMessage(event.target.value)} placeholder="Write a message" maxLength={1000} /><label><input type="checkbox" checked={notifyAll} onChange={(event) => setNotifyAll(event.target.checked)} /> Send to all students</label><button className="admin-notification-send" type="button" onClick={sendNotification} disabled={!!actionBusy || !notificationTitle.trim() || !notificationMessage.trim() || (!notifyAll && !selectedStudentIds.length)}>Send notification</button><button className="admin-polish-notification" type="button" onClick={polishNotification} disabled={notificationPolishing || !notificationMessage.trim()}>{notificationPolishing ? "Polishing..." : "Polish with GPT-4.1"}</button></div>{error && <p className="admin-error">{error}</p>}<div className="admin-table">{students.length ? students.map((student) => { const verified = student.verified === true; const details = studentDetails[student.id]; return <article key={student.id}><input className="admin-student-checkbox" type="checkbox" checked={selectedStudentIds.includes(student.id)} onChange={(event) => setSelectedStudentIds((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))} aria-label={`Select ${student.name}`} /><button className="admin-student-identity" type="button" onClick={() => toggleStudentDetails(student.id)}><strong>{student.name}</strong><span>{student.email}</span><i>{detailsBusy === student.id ? "…" : expandedStudent === student.id ? "−" : "+"}</i></button><span>{student.branch || "Unknown branch"} / {student.semester || "Unknown semester"}</span><span className={`admin-status ${verified ? "verified" : "pending"}`}>{verified ? "Verified" : "Locked"}</span><b>{verified ? `${student.credits ?? 0} credits` : "Credits locked"}</b><div className="admin-actions">{verified ? <><button type="button" onClick={() => runAction(student.id, "revoke-student")} disabled={!!actionBusy}>Revoke</button></> : <button className="admin-verify-button" type="button" onClick={() => verifyStudent(student.id)} disabled={!!actionBusy}>Verify access</button>}<button className="admin-delete-button" type="button" onClick={() => runAction(student.id, "delete-student")} disabled={!!actionBusy}>Delete</button></div>{expandedStudent === student.id && <div className="admin-student-details"><span><small>Email</small><b>{student.email}</b></span><span><small>Contact</small><b>{student.contactNumber || student.contact || "Not provided"}</b></span><span><small>Branch</small><b>{student.branch || "Not provided"}</b></span><span><small>Semester</small><b>{student.semester || "Not provided"}</b></span><span><small>USN</small><b>{student.usn || "Not provided"}</b></span><span><small>Joined</small><b>{student.createdAt ? new Date(student.createdAt).toLocaleDateString() : "Not available"}</b></span><div className="admin-model-access"><div className="admin-model-access-heading"><div><small>MODEL ACCESS</small><strong>Purchased models</strong></div><span>{details ? `${details.purchases.length} active` : "Loading..."}</span></div>{details && details.purchases.length ? details.purchases.map((purchase) => { const usage = details.usageByModel[purchase.itemId] || { requests: 0, credits: 0 }; const removing = actionBusy === `remove-model:${student.id}:${purchase.itemId}`; return <div className="admin-model-access-row" key={purchase.id || purchase.itemId}><div><strong>{purchase.name}</strong><small>{purchase.category} · Purchased {purchase.purchasedAt ? new Date(purchase.purchasedAt).toLocaleDateString() : "Date unavailable"}</small></div><span><b>{usage.requests}</b><small>requests</small></span><span><b>{usage.credits} credits</b><small>used</small></span><button type="button" onClick={() => removeMarketplacePurchase(student.id, purchase.itemId, purchase.name)} disabled={!!actionBusy}>{removing ? "Removing..." : "Remove access"}</button></div>; }) : details ? <p className="admin-empty">No marketplace models purchased.</p> : <p className="admin-empty">Loading model usage...</p>} {details && <div className="admin-usage-total"><span>Total usage</span><b>{details.total.requests} requests · {details.total.credits} credits</b></div>}</div></div>}</article>; }) : <p className="admin-empty">No student accounts found.</p>}</div></section>
  </main>;
}
