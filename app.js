const $ = (id) => document.getElementById(id);
const state = { friends: [], items: [], bills: [], lastSaved: null, imageUrl: null, scanning: false };
const colors = ["#eeeaff", "#fff0e5", "#e4f7ef", "#e7f1ff", "#fff0f4", "#f4edff"];
const currency = n => "Rs " + (Number(n || 0)).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const uid = () => "id-" + Math.random().toString(36).slice(2, 10);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const initials = name => String(name || "?").trim().split(/\s+/).slice(0,2).map(s => s[0] || "").join("").toUpperCase();

async function api(path, options = {}) {
  const response = await fetch(path, { headers: { "Content-Type": "application/json", ...(options.headers || {}) }, ...options });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Something went wrong.");
  }
  return response.json();
}
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}
function showView(view) {
  $("workspaceView").classList.toggle("hidden", view !== "workspace");
  $("editorView").classList.toggle("hidden", view !== "editor");
  $("historyView").classList.toggle("hidden", view !== "history");
  $("pageTitle").textContent = view === "editor" ? "Create a split" : view === "history" ? "Bill history" : "Bill workspace";
  document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view || (view === "editor" && btn.dataset.view === "workspace")));
  if (view === "history") renderHistory();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function resetEditor() {
  state.friends = []; state.items = []; state.lastSaved = null; state.scanning = false;
  $("billTitle").value = "Dinner with friends"; $("taxInput").value = "0"; $("tipInput").value = "0"; $("serviceInput").value = "0";
  $("receiptInput").value = ""; $("receiptPreview").src = ""; $("receiptPreview").classList.add("hidden");
  $("scanBtn").disabled = true; $("scanStatus").textContent = "No image selected";
  renderFriends(); renderItems(); recalculate();
}
function openNewBill() { resetEditor(); showView("editor"); }
function addFriend(name) {
  name = String(name || "").trim();
  if (!name) return toast("Enter a friend's name first.");
  if (state.friends.some(f => f.name.toLowerCase() === name.toLowerCase())) return toast("That friend is already on the list.");
  state.friends.push({ id: uid(), name });
  $("friendName").value = "";
  renderFriends(); renderItems(); recalculate();
}
function removeFriend(id) {
  state.friends = state.friends.filter(f => f.id !== id);
  state.items.forEach(item => item.assignedTo = item.assignedTo.filter(fid => fid !== id));
  renderFriends(); renderItems(); recalculate();
}
function renderFriends() {
  const wrap = $("friendList");
  if (!state.friends.length) { wrap.innerHTML = '<span class="field-hint">No friends added yet. Add at least one person to start assigning items.</span>'; return; }
  wrap.innerHTML = state.friends.map((f,i) => `<div class="friend-chip"><span class="friend-avatar" style="background:${colors[i%colors.length]}">${escapeHtml(initials(f.name))}</span><span>${escapeHtml(f.name)}</span><button class="remove-friend" data-remove-friend="${f.id}" aria-label="Remove ${escapeHtml(f.name)}">×</button></div>`).join("");
  wrap.querySelectorAll("[data-remove-friend]").forEach(btn => btn.addEventListener("click", () => removeFriend(btn.dataset.removeFriend)));
}
function addItem(name = "", price = 0, quantity = 1, assignedTo = []) {
  state.items.push({ id: uid(), name, price: Number(price) || 0, quantity: Number(quantity) || 1, assignedTo });
  renderItems(); recalculate();
}
function renderItems() {
  const body = $("itemsBody");
  if (!state.items.length) {
    body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#9aa1b2;padding:25px 8px;font-size:11px">No items yet. Scan a receipt or add an item manually.</td></tr>';
  } else {
    body.innerHTML = state.items.map(item => {
      const options = state.friends.map(f => `<option value="${f.id}" ${item.assignedTo.includes(f.id) ? "selected" : ""}>${escapeHtml(f.name)}</option>`).join("");
      const assignedText = item.assignedTo.length ? item.assignedTo.map(id => state.friends.find(f => f.id === id)?.name).filter(Boolean).join(", ") : "Unassigned";
      return `<tr data-item-row="${item.id}">
        <td><input type="text" data-field="name" value="${escapeHtml(item.name)}" placeholder="Food or drink"></td>
        <td><input type="number" data-field="quantity" min="0.01" step="0.01" value="${item.quantity}"></td>
        <td><input type="number" data-field="price" min="0" step="0.01" value="${item.price}"></td>
        <td><select class="assign-select" data-field="assignedTo" multiple size="1" title="Hold Ctrl (Windows) or Command (Mac) to select multiple friends" aria-label="Assign ${escapeHtml(item.name || "item")} to friends">${options}</select><small style="display:block;color:#9aa1b2;font-size:9px;margin-top:4px">${escapeHtml(assignedText)}</small></td>
        <td><button class="delete-item" data-delete-item="${item.id}" title="Remove item">×</button></td>
      </tr>`;
    }).join("");
    body.querySelectorAll("[data-item-row]").forEach(row => {
      const id = row.dataset.itemRow;
      row.querySelectorAll("[data-field]").forEach(input => {
        input.addEventListener("change", () => {
          const item = state.items.find(it => it.id === id); if (!item) return;
          if (input.dataset.field === "assignedTo") item.assignedTo = Array.from(input.selectedOptions).map(o => o.value);
          else if (input.dataset.field === "price") item.price = Math.max(0, Number(input.value) || 0);
          else if (input.dataset.field === "quantity") item.quantity = Math.max(0.01, Number(input.value) || 1);
          else item.name = input.value.trim();
          if (input.dataset.field === "assignedTo") renderItems();
          recalculate();
        });
      });
    });
    body.querySelectorAll("[data-delete-item]").forEach(btn => btn.addEventListener("click", () => {
      state.items = state.items.filter(it => it.id !== btn.dataset.deleteItem); renderItems(); recalculate();
    }));
  }
  $("itemCount").textContent = `${state.items.length} item${state.items.length === 1 ? "" : "s"}`;
}
function calculate() {
  const subtotal = state.items.reduce((sum, item) => sum + Math.max(0, Number(item.price) || 0) * Math.max(.01, Number(item.quantity) || 1), 0);
  const tax = Math.max(0, Number($("taxInput").value) || 0);
  const tip = Math.max(0, Number($("tipInput").value) || 0);
  const serviceCharge = Math.max(0, Number($("serviceInput").value) || 0);
  const totals = Object.fromEntries(state.friends.map(f => [f.id, { friendId:f.id, name:f.name, items:0, tax:0, tip:0, serviceCharge:0, total:0 }]));
  state.items.forEach(item => {
    const people = [...new Set(item.assignedTo)].filter(id => totals[id]);
    if (!people.length) return;
    const lineTotal = Math.max(0, Number(item.price) || 0) * Math.max(.01, Number(item.quantity) || 1);
    const perPerson = lineTotal / people.length;
    people.forEach(id => totals[id].items += perPerson);
  });
  const assignedSubtotal = Object.values(totals).reduce((sum, s) => sum + s.items, 0);
  Object.values(totals).forEach(s => {
    const ratio = assignedSubtotal > 0 ? s.items / assignedSubtotal : 0;
    s.tax = tax * ratio; s.tip = tip * ratio; s.serviceCharge = serviceCharge * ratio;
    s.total = s.items + s.tax + s.tip + s.serviceCharge;
  });
  return { subtotal, tax, tip, serviceCharge, grandTotal: subtotal + tax + tip + serviceCharge, shares: Object.values(totals), assignedSubtotal };
}
function recalculate() {
  const c = calculate();
  $("subtotalLabel").textContent = currency(c.subtotal);
  $("summarySubtotal").textContent = currency(c.subtotal);
  $("summaryTax").textContent = currency(c.tax);
  $("summaryTip").textContent = currency(c.tip);
  $("summaryService").textContent = currency(c.serviceCharge);
  $("summaryTotal").textContent = currency(c.grandTotal);
  $("shareCount").textContent = `${state.friends.length} ${state.friends.length === 1 ? "person" : "people"}`;
  const list = $("sharesList");
  if (!state.friends.length) list.innerHTML = '<div class="mini-empty">Add friends and assign items to see the split.</div>';
  else list.innerHTML = c.shares.map((s,i) => `<div class="share-row"><div class="share-avatar" style="background:${colors[i%colors.length]}">${escapeHtml(initials(s.name))}</div><div class="share-person"><strong>${escapeHtml(s.name)}</strong><small>${currency(s.items)} items + ${currency(s.tax+s.tip+s.serviceCharge)} extras</small></div><div class="share-amount">${currency(s.total)}</div></div>`).join("");
  return c;
}
function parseReceiptText(text) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const parsed = [];
  const totalKeywords = /\b(subtotal|sub total|total|tax|gst|vat|tip|service|discount|change|cash|visa|mastercard|balance|amount due|thank you|receipt|date|time|table|server|phone|address|qty|quantity)\b/i;
  for (const line of lines) {
    const cleaned = line.replace(/[|]/g, " ").replace(/\s+/g, " ").trim();
    if (totalKeywords.test(cleaned)) continue;
    const match = cleaned.match(/^(.*?)(?:\s{1,}|[.·•]+\s*|x\s*)\$?\s*(-?\d{1,7}(?:[.,]\d{1,2})?)\s*$/i);
    if (!match) continue;
    let name = match[1].replace(/^[\d#.)\-\s]+/, "").replace(/[.·•\-]+$/, "").trim();
    const price = Number(match[2].replace(",", "."));
    if (name.length < 2 || !Number.isFinite(price) || price < 0 || name.length > 70) continue;
    if (/^\d+$/.test(name)) continue;
    parsed.push({ name, price, quantity: 1 });
  }
  const unique = [];
  parsed.forEach(p => {
    if (!unique.some(x => x.name.toLowerCase() === p.name.toLowerCase() && x.price === p.price)) unique.push(p);
  });
  return unique;
}
function extractCharge(text, labels) {
  const escaped = labels.join("|");
  const regex = new RegExp(`(?:${escaped})[^\\d\\n]{0,18}(?:PKR|Rs\\.?|\\$)?\\s*(\\d{1,7}(?:[.,]\\d{1,2})?)`, "i");
  const m = text.match(regex);
  return m ? Math.max(0, Number(m[1].replace(",", ".")) || 0) : 0;
}
async function scanReceipt() {
  const file = $("receiptInput").files[0];
  if (!file || state.scanning) return;
  if (!window.Tesseract) return toast("OCR library did not load. Check your internet connection and refresh.");
  state.scanning = true; $("scanBtn").disabled = true; $("scanBtn").textContent = "Scanning…";
  $("scanStatus").textContent = "Reading receipt text…";
  try {
    const result = await Tesseract.recognize(file, "eng", { logger: m => {
      if (m.status === "recognizing text") $("scanStatus").textContent = `Reading receipt… ${Math.round((m.progress || 0)*100)}%`;
    }});
    const text = result.data.text || "";
    const parsed = parseReceiptText(text);
    if (!parsed.length) {
      $("scanStatus").textContent = "No clear items detected";
      $("ocrDebugText")?.remove();
      const debug = document.createElement("details"); debug.id = "ocrDebugText"; debug.style.cssText = "margin-top:12px;font-size:11px;color:#7c8497";
      debug.innerHTML = `<summary>View OCR text and enter items manually</summary><pre style="white-space:pre-wrap;max-height:150px;overflow:auto;background:#f8f8fc;padding:10px;border-radius:8px">${escapeHtml(text || "No text detected")}</pre>`;
      $("scanStatus").parentElement.insertAdjacentElement("afterend", debug);
      toast("OCR couldn't confidently identify line items. You can add them manually.");
    } else {
      state.items = parsed.map(p => ({ ...p, id:uid(), assignedTo:[] }));
      const tax = extractCharge(text, ["tax", "gst", "vat"]);
      const tip = extractCharge(text, ["tip", "gratuity"]);
      const service = extractCharge(text, ["service charge", "service"]);
      $("taxInput").value = tax; $("tipInput").value = tip; $("serviceInput").value = service;
      renderItems(); recalculate();
      $("scanStatus").textContent = `${parsed.length} possible item${parsed.length === 1 ? "" : "s"} found — please review`;
      toast(`Found ${parsed.length} possible items. Review names and prices before saving.`);
    }
    if (text.trim()) console.info("OCR text (review in browser console if needed):", text);
  } catch (error) {
    console.error(error); $("scanStatus").textContent = "Scan failed";
    toast("Receipt scan failed. Try a clearer photo or enter items manually.");
  } finally {
    state.scanning = false; $("scanBtn").disabled = !$("receiptInput").files[0]; $("scanBtn").textContent = "✦ Scan receipt with OCR";
  }
}
function validateBill() {
  if (!String($("billTitle").value).trim()) return "Enter a name for this bill.";
  if (!state.friends.length) return "Add at least one friend.";
  if (!state.items.length) return "Add or scan at least one item.";
  if (state.items.some(i => !i.name.trim())) return "Every item needs a name.";
  if (state.items.some(i => i.price < 0 || i.quantity <= 0)) return "Item prices must be zero or more and quantities must be positive.";
  const unassigned = state.items.filter(i => !i.assignedTo.some(id => state.friends.some(f => f.id === id)));
  if (unassigned.length) return `Assign every item before saving. Unassigned: ${unassigned.map(i=>i.name).join(", ")}.`;
  return "";
}
async function saveBill() {
  const problem = validateBill(); if (problem) return toast(problem);
  const calc = recalculate();
  const payload = {
    title: $("billTitle").value.trim(), currency:"PKR",
    friends: state.friends, items: state.items.map(i => ({...i})),
    subtotal: calc.subtotal, tax:calc.tax, tip:calc.tip, serviceCharge:calc.serviceCharge,
    grandTotal:calc.grandTotal, shares:calc.shares
  };
  $("saveBillBtn").disabled = true; $("saveBillBtn").textContent = "Saving…";
  try {
    const saved = await api("/api/bills", { method:"POST", body:JSON.stringify(payload) });
    state.lastSaved = saved;
    state.bills.unshift(saved);
    renderRecent(); showResult(saved); toast("Bill saved successfully.");
  } catch (error) { toast(error.message); }
  finally { $("saveBillBtn").disabled = false; $("saveBillBtn").textContent = "Save bill & summary →"; }
}
function showResult(bill) {
  $("modalDescription").textContent = `${bill.title} · ${bill.friends.length} friends · Total ${currency(bill.grandTotal)}`;
  $("modalShares").innerHTML = (bill.shares || []).map((s,i) => `<div class="share-row"><div class="share-avatar" style="background:${colors[i%colors.length]}">${escapeHtml(initials(s.name))}</div><div class="share-person"><strong>${escapeHtml(s.name)}</strong><small>Items ${currency(s.items)} · Extras ${currency((s.tax||0)+(s.tip||0)+(s.serviceCharge||0))}</small></div><div class="share-amount">${currency(s.total)}</div></div>`).join("");
  $("resultModal").classList.remove("hidden");
}
function shareText(bill) {
  const lines = [`🍽️ ${bill.title} — SplitSmart AI`, "", `Total bill: ${currency(bill.grandTotal)}`, "Individual shares:"];
  (bill.shares || []).forEach(s => lines.push(`• ${s.name}: ${currency(s.total)} (items ${currency(s.items)}, tax ${currency(s.tax)}, tip ${currency(s.tip)}, service ${currency(s.serviceCharge)})`));
  lines.push("", "Split fairly with SplitSmart AI.");
  return lines.join("\n");
}
function shareWhatsapp(bill) {
  if (!bill) return;
  window.open("https://wa.me/?text=" + encodeURIComponent(shareText(bill)), "_blank", "noopener,noreferrer");
}
function renderRecent() {
  const bills = state.bills.slice(0,3);
  const wrap = $("recentBills");
  if (!bills.length) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-symbol">◷</div><strong>No bills saved yet</strong><p>Create your first bill and it will appear here.</p><button class="button button-primary" id="emptyCreateAgain">Create first bill</button></div>';
    $("emptyCreateAgain").addEventListener("click", openNewBill); return;
  }
  wrap.innerHTML = bills.map(b => `<div class="recent-bill-card"><div class="bill-card-icon">▤</div><div class="bill-card-info"><strong>${escapeHtml(b.title)}</strong><small>${new Date(b.createdAt || Date.now()).toLocaleDateString()} · ${(b.friends||[]).length} friends</small></div><div class="bill-card-total">${currency(b.grandTotal)}</div><div class="bill-card-actions"><button class="small-action" data-share="${b._id}">Share</button></div></div>`).join("");
  wrap.querySelectorAll("[data-share]").forEach(btn => btn.addEventListener("click", () => shareWhatsapp(state.bills.find(b=>b._id===btn.dataset.share))));
}
function renderHistory() {
  const wrap = $("historyList");
  if (!state.bills.length) { wrap.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-symbol">◷</div><strong>No saved bills</strong><p>Your saved splits will appear here.</p><button class="button button-primary" id="historyEmptyCreate">Create a bill</button></div>'; $("historyEmptyCreate").addEventListener("click", openNewBill); return; }
  wrap.innerHTML = state.bills.map(b => `<article class="history-card"><div class="bill-card-icon">▤</div><div class="bill-card-info"><strong>${escapeHtml(b.title)}</strong><small>${new Date(b.createdAt || Date.now()).toLocaleDateString()} · ${(b.friends||[]).length} friends · ${(b.items||[]).length} items</small></div><div class="history-bottom"><strong>${currency(b.grandTotal)}</strong><div><button class="small-action" data-history-share="${b._id}">Share summary</button> <button class="small-action" data-history-delete="${b._id}">Delete</button></div></div></article>`).join("");
  wrap.querySelectorAll("[data-history-share]").forEach(btn => btn.addEventListener("click", () => shareWhatsapp(state.bills.find(b=>b._id===btn.dataset.historyShare))));
  wrap.querySelectorAll("[data-history-delete]").forEach(btn => btn.addEventListener("click", async () => {
    if (!confirm("Delete this saved bill?")) return;
    try { await api(`/api/bills/${encodeURIComponent(btn.dataset.historyDelete)}`, {method:"DELETE"}); state.bills = state.bills.filter(b=>b._id!==btn.dataset.historyDelete); renderHistory(); renderRecent(); toast("Bill deleted."); }
    catch(e) { toast(e.message); }
  }));
}
async function loadBills() {
  try {
    const [bills, health] = await Promise.all([api("/api/bills"), api("/api/health")]);
    state.bills = bills;
    $("dbStatus").textContent = health.database === "mongodb" ? "MongoDB connected" : "Demo storage";
    $("dbStatus").previousElementSibling?.classList.toggle("status-dot", true);
    renderRecent();
  } catch {
    $("dbStatus").textContent = "Server unavailable";
    renderRecent();
  }
}
function initUpload() {
  const input = $("receiptInput"), zone = $("uploadZone");
  input.addEventListener("change", () => {
    const file = input.files[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { toast("Please select an image file."); input.value=""; return; }
    if (file.size > 12 * 1024 * 1024) { toast("Please use an image smaller than 12 MB."); input.value=""; return; }
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    state.imageUrl = URL.createObjectURL(file);
    $("receiptPreview").src = state.imageUrl; $("receiptPreview").classList.remove("hidden");
    $("scanBtn").disabled = false; $("scanStatus").textContent = `${file.name} · ${(file.size/1024/1024).toFixed(1)} MB selected`;
    $("ocrDebugText")?.remove();
  });
  ["dragenter","dragover"].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.style.borderColor="#7257e8"; }));
  ["dragleave","drop"].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.style.borderColor=""; }));
  zone.addEventListener("drop", e => {
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) return toast("Drop a receipt image file.");
    const transfer = new DataTransfer(); transfer.items.add(file); input.files = transfer.files; input.dispatchEvent(new Event("change"));
  });
}
function bindEvents() {
  $("newBillBtn").addEventListener("click", openNewBill);
  $("heroStartBtn").addEventListener("click", openNewBill);
  $("emptyCreateBtn").addEventListener("click", openNewBill);
  $("historyNewBtn").addEventListener("click", openNewBill);
  $("backToWorkspace").addEventListener("click", () => showView("workspace"));
  $("viewAllBtn").addEventListener("click", () => showView("history"));
  $("addFriendBtn").addEventListener("click", () => addFriend($("friendName").value));
  $("friendName").addEventListener("keydown", e => { if(e.key==="Enter") addFriend($("friendName").value); });
  $("addItemBtn").addEventListener("click", () => addItem("",0,1,[]));
  $("scanBtn").addEventListener("click", scanReceipt);
  ["taxInput","tipInput","serviceInput"].forEach(id => $(id).addEventListener("input", recalculate));
  $("billTitle").addEventListener("input", () => {});
  $("saveBillBtn").addEventListener("click", saveBill);
  $("closeModal").addEventListener("click", () => $("resultModal").classList.add("hidden"));
  $("doneBtn").addEventListener("click", () => { $("resultModal").classList.add("hidden"); showView("workspace"); renderRecent(); });
  $("shareWhatsappBtn").addEventListener("click", () => shareWhatsapp(state.lastSaved));
  $("resultModal").addEventListener("click", e => { if(e.target === $("resultModal")) $("resultModal").classList.add("hidden"); });
  document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view)));
}
bindEvents(); initUpload(); renderFriends(); renderItems(); recalculate(); loadBills();
