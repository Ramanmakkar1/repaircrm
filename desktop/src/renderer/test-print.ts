// Fills in the test page from ?kind= (receipt | label | ticket | document).
const kind = new URLSearchParams(location.search).get("kind") ?? "receipt";
const names: Record<string, string> = { receipt: "Receipts", label: "Labels", ticket: "Repair tickets", document: "Invoices and other pages" };
document.body.className = kind === "ticket" ? "document" : kind in names ? kind : "receipt";
document.getElementById("kind")!.textContent = names[kind] ?? "Receipts";
document.getElementById("when")!.textContent = new Date().toLocaleString();
