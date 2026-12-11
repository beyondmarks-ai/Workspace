"use client";

import { useEffect, useState } from "react";
import AzureDatabaseControls from "./azure-database-controls";
import Coupons, { updateAcademy } from "./coupons";

const tabs = ["Students", "Coupons", "Notifications", "Infrastructure"];
const accessLabels = { paid: "Paid", complimentary: "Complimentary", pending: "No active access" };
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

async function adminRequest(body, endpoint = "/api/admin") {
  const response = await fetch(endpoint, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || "The request could not be completed."), { status: response.status });
  return result;
}

function Brand() {
  return <div className="gm-brand"><span aria-hidden="true">b<span>.</span></span><strong>Beyond Marks Online</strong></div>;
}

function Gate({ locked, error, onError, onRetry }) {
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function unlock(event) {
    event.preventDefault();
    setBusy(true);
    onError("");
    try {
      await adminRequest({ action: "verify-admin", pin, code });
      window.location.reload();
    } catch (reason) {
      onError(reason.message);
      setBusy(false);
    }
  }

  return <main className="godmode-shell gm-lock-screen">
    <div className="gm-lock-layout">
      <header className="gm-lock-brand">
        <Brand />
        <div><h1>Godmode</h1><p>Academy administration</p></div>
      </header>
      <section className="gm-lock-form" aria-labelledby="gm-lock-title">
        <h2 id="gm-lock-title">{locked ? "Unlock dashboard" : "Checking access"}</h2>
        {locked ? <>
          <p>Enter your admin PIN and the current code from your authenticator.</p>
          <form onSubmit={unlock}>
            <label>Admin PIN<input type="password" value={pin} onChange={event => setPin(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
            <label>Authenticator code<input value={code} onChange={event => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <button type="submit" className="gm-primary" disabled={busy}>{busy ? "Verifying…" : "Unlock dashboard"}</button>
          </form>
        </> : <>
          <p role={error ? "alert" : "status"}>{error || "Checking your session…"}</p>
          {error && <button type="button" onClick={onRetry}>Try again</button>}
        </>}
        <a href="/dashboard">Back to Workspace <span aria-hidden="true">↗</span></a>
      </section>
    </div>
  </main>;
}

function StudentDetails({ student, details, loading, blocked, onRemove, onDelete }) {
  const entries = {
    "Account ID": student.id, Email: student.email, Phone: student.verifiedPhone || student.contactNumber || (/^\+?[0-9][0-9\s-]+$/.test(student.contact || "") ? student.contact : ""),
    Branch: student.branch, Semester: student.semester, USN: student.usn,
    Joined: Number.isFinite(Date.parse(student.createdAt)) ? date.format(new Date(student.createdAt)) : "",
  };
  return <div className="gm-details">
    <dl>{Object.entries(entries).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>
    <section className="gm-models">
      <h3>Purchased models</h3>
      {loading ? <p role="status">Loading usage…</p> : !details ? null : <>
        {details.purchases.length ? <ul>{details.purchases.map(purchase => {
          const usage = details.usageByModel[purchase.itemId] || { requests: 0, credits: 0 };
          return <li key={purchase.id || purchase.itemId}>
            <span><strong>{purchase.name}</strong><small>{purchase.category} · {number.format(usage.requests)} requests · {number.format(usage.credits)} credits</small></span>
            <button type="button" disabled={blocked} onClick={() => onRemove(purchase)}>Remove access</button>
          </li>;
        })}</ul> : <p>No marketplace models purchased.</p>}
        <p>Total usage: {number.format(details.total.requests)} requests and {number.format(details.total.credits)} credits</p>
      </>}
    </section>
    <button className="gm-danger" type="button" disabled={blocked} onClick={onDelete}>Delete student account</button>
  </div>;
}

export default function AdminConsole() {
  const [data, setData] = useState(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("Students");
  const [query, setQuery] = useState("");
  const [watermarkCode, setWatermarkCode] = useState("");
  const [watermarkMatch, setWatermarkMatch] = useState(null);
  const [access, setAccess] = useState("all");
  const [pending, setPending] = useState("");
  const [selection, setSelection] = useState([]);
  const [expanded, setExpanded] = useState("");
  const [details, setDetails] = useState({});
  const [showCreditForm, setShowCreditForm] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditDirection, setCreditDirection] = useState("add");
  const [creditNote, setCreditNote] = useState("");
  const [title, setTitle] = useState("");
  const [notification, setNotification] = useState("");
  const [notifyAll, setNotifyAll] = useState(false);

  function displayError(reason) {
    if (reason.status === 401) { setData(null); setLocked(true); }
    else setError(reason.message);
  }

  async function load() {
    try {
      setData(await adminRequest());
      setLocked(false);
    } catch (reason) { displayError(reason); }
  }
  useEffect(() => { void load(); }, []);

  async function perform(action, work) {
    setPending(action);
    setError("");
    setMessage("");
    try { await work(); }
    catch (reason) { displayError(reason); }
    finally { setPending(""); }
  }

  function changeAccess(student, grant) {
    void perform(student.id, async () => {
      await updateAcademy({ studentId: student.id, action: grant ? "grant-access" : "revoke-access" });
      await load();
      setMessage(grant ? "Complimentary access granted." : "Complimentary access revoked.");
    });
  }

  function toggleDetails(studentId) {
    if (expanded === studentId) { setExpanded(""); return; }
    setExpanded(studentId);
    if (!details[studentId]) void perform("details", async () => {
      const result = await adminRequest({ action: "student-usage", studentId });
      setDetails(current => ({ ...current, [studentId]: result }));
    });
  }

  function lookupWatermark(event) {
    event.preventDefault();
    setWatermarkMatch(null);
    setExpanded("");
    void perform("watermark", async () => {
      const match = await adminRequest({ viewerId: watermarkCode }, "/api/admin/academy/watermark");
      if (!data.users.some(student => student.id === match.studentId)) {
        const refreshed = await adminRequest();
        setData(refreshed);
        if (!refreshed.users.some(student => student.id === match.studentId)) {
          throw new Error("The matching account is no longer in the student roster.");
        }
      }
      setWatermarkMatch(match);
      setExpanded(match.studentId);
      const result = await adminRequest({ action: "student-usage", studentId: match.studentId });
      setDetails(current => ({ ...current, [match.studentId]: result }));
    });
  }

  function deleteStudent(student) {
    if (!window.confirm("Delete this student account permanently?")) return;
    void perform(student.id, async () => {
      await adminRequest({ action: "delete-student", studentId: student.id });
      setSelection(current => current.filter(id => id !== student.id));
      setExpanded("");
      await load();
      setMessage("Student account deleted.");
    });
  }

  function removeModel(studentId, purchase) {
    if (!window.confirm("Remove " + purchase.name + " access from this student?")) return;
    void perform("model", async () => {
      const result = await adminRequest({ action: "remove-marketplace-purchase", studentId, itemId: purchase.itemId });
      setDetails(current => ({ ...current, [studentId]: { ...current[studentId], purchases: result.purchases } }));
      await load();
      setMessage("Model access removed.");
    });
  }

  function saveCredits(event) {
    event.preventDefault();
    void perform("credits", async () => {
      await adminRequest({ action: "adjust-credits-bulk", studentIds: selection, delta: (creditDirection === "add" ? 1 : -1) * Number(creditAmount), note: creditNote });
      await load();
      setSelection([]);
      setShowCreditForm(false);
      setCreditAmount("");
      setCreditNote("");
      setMessage("Credit balances updated.");
    });
  }

  function sendNotification(event) {
    event.preventDefault();
    void perform("notification", async () => {
      const result = await adminRequest({ action: "send-notification", studentIds: selection, allStudents: notifyAll, title, message: notification });
      setTitle("");
      setNotification("");
      setNotifyAll(false);
      setMessage("Notification sent to " + number.format(result.sent) + (result.sent === 1 ? " student." : " students."));
    });
  }

  function polish(value, apply) {
    void perform("polish", async () => {
      const result = await adminRequest({ action: "polish-comment", comment: value });
      apply(result.comment);
    });
  }

  if (!data) return <Gate locked={locked} error={error} onError={setError} onRetry={() => { setError(""); void load(); }} />;

  const students = data.users.filter(user => user.role === "student");
  const term = query.trim().toLowerCase();
  const visible = students.filter(student => watermarkMatch ? student.id === watermarkMatch.studentId :
    (access === "all" || (student.academyAccess || "pending") === access) &&
    [student.name, student.email, student.verifiedPhone, student.contactNumber, student.branch, student.semester, student.usn].some(value => String(value || "").toLowerCase().includes(term))
  );
  const stats = [
    ["Students", students.length], ["Paid access", students.filter(student => student.academyAccess === "paid").length],
    ["No active access", students.filter(student => !student.academyAccess).length], ["Student credits", data.summary.credits],
  ];

  return <main className="godmode-shell">
    <header className="gm-masthead">
      <div className="gm-wrap gm-topline">
        <Brand />
        <button type="button" onClick={() => perform("lock", async () => {
          await adminRequest({ action: "logout-admin" });
          window.location.reload();
        })} disabled={!!pending}>Lock dashboard</button>
      </div>
      <div className="gm-wrap gm-hero">
        <h1>Godmode</h1>
        <p>Academy administration</p>
      </div>
    </header>

    <div className="gm-wrap gm-content">
      <dl className="gm-stats" aria-label="Academy overview">
        {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{number.format(value)}</dd></div>)}
      </dl>
      <nav className="gm-tabs" aria-label="Godmode sections">
        {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => { setTab(name); setError(""); setMessage(""); }}>{name}</button>)}
      </nav>

      {error && <p className="admin-error gm-feedback" role="alert">{error}</p>}
      {message && <p className="gm-success gm-feedback" role="status">{message}</p>}

      {tab === "Students" && <section className="admin-card" aria-labelledby="gm-watermark-heading">
        <div className="admin-card-heading"><h2 id="gm-watermark-heading">Watermark lookup</h2></div>
        <form className="gm-watermark-form" onSubmit={lookupWatermark}>
          <label>Viewer ID<input value={watermarkCode} onChange={event => setWatermarkCode(event.target.value)}
            placeholder="BM-0123456789AB" autoComplete="off" spellCheck={false} maxLength={32} required /></label>
          <div className="gm-actions">
            <button className="gm-primary" type="submit" disabled={!!pending || !watermarkCode.trim()}>
              {pending === "watermark" ? "Looking up…" : "Find student"}
            </button>
            {watermarkMatch && <button type="button" disabled={!!pending} onClick={() => {
              setWatermarkMatch(null);
              setWatermarkCode("");
              setExpanded("");
            }}>Clear match</button>}
          </div>
          {watermarkMatch && <p role="status">Matched recording: {watermarkMatch.lesson === "demo" ? "Academy video demo" : watermarkMatch.lesson}</p>}
        </form>
      </section>}
      {tab === "Students" && <section className="admin-card" aria-labelledby="gm-students-heading">
        <div className="admin-card-heading gm-roster-heading">
          <div><h2 id="gm-students-heading">Student accounts</h2><p>{number.format(visible.length)} of {number.format(students.length)} students</p></div>
          {!watermarkMatch && students.length > 0 && <div className="gm-filters">
            <label>Search<input type="search" placeholder="Name, email or phone" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <label>Access<select aria-label="Access" value={access} onChange={event => setAccess(event.target.value)}>
              <option value="all">All students</option>
              {Object.entries(accessLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>}
        </div>
        {!!selection.length && <div className="gm-selection">
          <strong>{selection.length} selected</strong>
          <button type="button" onClick={() => setShowCreditForm(current => !current)}>{showCreditForm ? "Close credit adjustment" : "Adjust credits"}</button>
          <button type="button" onClick={() => setTab("Notifications")}>Send notification</button>
          <button type="button" className="gm-quiet" onClick={() => { setSelection([]); setShowCreditForm(false); }}>Clear selection</button>
        </div>}
        {showCreditForm && !!selection.length && <form className="gm-credit-form" onSubmit={saveCredits}>
          <label>Adjustment<select aria-label="Adjustment" value={creditDirection} onChange={event => setCreditDirection(event.target.value)}><option value="add">Add credits</option><option value="remove">Remove credits</option></select></label>
          <label>Amount<input type="number" min=".01" max="1000000" step=".01" value={creditAmount} onChange={event => setCreditAmount(event.target.value)} required /></label>
          <label>Reason<input value={creditNote} onChange={event => setCreditNote(event.target.value)} maxLength={500} required /></label>
          <div className="gm-actions">
            <button type="button" onClick={() => polish(creditNote, setCreditNote)} disabled={!!pending || !creditNote.trim()}>Polish with GPT-4.1</button>
            <button type="submit" className="gm-primary" disabled={!!pending || !creditNote.trim()}>Save adjustment</button>
          </div>
        </form>}
        {!visible.length ? <div className="gm-empty">
          <strong>{students.length ? "No matching students" : "No students yet"}</strong>
          <p>{students.length ? "Try another search or access filter." : "Students will appear here after they register."}</p>
        </div> : <div className="gm-roster">
          <div className="gm-roster-labels" aria-hidden="true"><span>Student</span><span>Access</span><span>Credits</span><span>Actions</span></div>
          {visible.map(student => {
            const status = student.academyAccess || "pending";
            const isSelected = selection.includes(student.id);
            return <article key={student.id}>
              <div className="gm-student">
                <div className="gm-person">
                  <label className="gm-check"><input type="checkbox" aria-label={"Select " + student.name} checked={isSelected} onChange={event => setSelection(current => event.target.checked ? [...current, student.id] : current.filter(id => id !== student.id))} /></label>
                  <span className="gm-initial" aria-hidden="true">{(student.name || "S").trim().slice(0, 1).toUpperCase()}</span>
                  <div><strong>{student.name}</strong><small>{student.email || student.verifiedPhone || student.contactNumber || "No email on file"}</small></div>
                </div>
                <div><span className={"gm-status gm-status-" + status}>{accessLabels[status] || status}</span></div>
                <div className="gm-balance">{number.format(student.credits ?? 0)} <span>credits</span></div>
                <div className="gm-actions">
                  {student.academyGrant ? <button type="button" disabled={!!pending} onClick={() => changeAccess(student, false)}>Revoke free access</button> :
                    status === "pending" && <button type="button" className="gm-primary" disabled={!!pending} onClick={() => changeAccess(student, true)}>Grant free access</button>}
                  <button type="button" aria-expanded={expanded === student.id} aria-label={"Details for " + student.name} disabled={!!pending} onClick={() => toggleDetails(student.id)}>{expanded === student.id ? "Close" : "Details"}</button>
                </div>
              </div>
              {expanded === student.id && <StudentDetails student={student} details={details[student.id]} loading={pending === "details" || pending === "watermark"}
                blocked={!!pending} onRemove={purchase => removeModel(student.id, purchase)} onDelete={() => deleteStudent(student)} />}
            </article>;
          })}
        </div>}
      </section>}

      {tab === "Coupons" && <Coupons />}
      {tab === "Notifications" && <section className="admin-card" aria-labelledby="gm-notify-heading">
        <div className="admin-card-heading"><div><h2 id="gm-notify-heading">Send a notification</h2><p>{notifyAll ? number.format(students.length) + " students" : number.format(selection.length) + " selected"}</p></div></div>
        <form className="gm-notification" onSubmit={sendNotification}>
          <label>Title<input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} required /></label>
          <label>Message<textarea value={notification} onChange={event => setNotification(event.target.value)} maxLength={1000} rows={5} required /></label>
          <label className="gm-checkbox-label"><input type="checkbox" checked={notifyAll} onChange={event => setNotifyAll(event.target.checked)} /> Send to all students</label>
          <div className="gm-actions">
            <button type="button" onClick={() => polish(notification, setNotification)} disabled={!!pending || !notification.trim()}>Polish with GPT-4.1</button>
            <button type="submit" className="gm-primary" disabled={!!pending || !title.trim() || !notification.trim() || !(notifyAll ? students.length : selection.length)}>Send notification</button>
          </div>
        </form>
      </section>}
      {tab === "Infrastructure" && <>
        <AzureDatabaseControls />
        <section className="admin-card" aria-labelledby="gm-databases-heading">
          <div className="admin-card-heading"><div><h2 id="gm-databases-heading">Database requests</h2>
            {!data.postgresProvisioningReady && !!data.databaseRequests?.length && <p>Connect Azure PostgreSQL to provision student databases.</p>}
          </div></div>
          {data.databaseRequests?.length ? <ul className="gm-database-list">{data.databaseRequests.map(request => <li key={request.studentId}>
            <div><strong>{request.name}</strong><small>{request.sizeMb < 1000 ? request.sizeMb + " MB" : request.sizeMb / 1000 + " GB"}</small></div>
            {request.provisioned ? <span className="gm-status gm-status-paid">Provisioned</span> : request.needsUpdate ? <span>Awaiting updated request</span> :
              <button type="button" className="gm-primary" disabled={!!pending || !data.postgresProvisioningReady} onClick={() => perform(request.studentId, async () => {
                await adminRequest({ studentId: request.studentId }, "/api/admin/database");
                await load();
                setMessage("Database provisioned.");
              })}>{pending === request.studentId ? "Provisioning…" : "Provision 2-day pilot"}</button>}
          </li>)}</ul> : <div className="gm-empty"><strong>No database requests</strong></div>}
        </section>
      </>}
    </div>
  </main>;
}
