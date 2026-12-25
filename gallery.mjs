import { readFileSync, writeFileSync } from "node:fs";
const frames = [
  [
    "welcome",
    "First visit",
    "An empty ledger offers photo capture and manual entry.",
  ],
  [
    "capture",
    "Add a receipt",
    "The camera, library and keyboard share a single entry point.",
  ],
  [
    "review",
    "Check the reading",
    "A total of $18.25 wins over $50 tendered. Verify the image before saving.",
  ],
  [
    "home",
    "Monthly overview",
    "The violet card shows net spending and the amount left in the monthly budget.",
  ],
  [
    "ledger",
    "Receipt history",
    "Find an entry by name or notes, filter by category and open it to edit.",
  ],
  [
    "insights",
    "Spending insights",
    "Compare purchases and refunds with the prior calendar month.",
  ],
  [
    "settings",
    "Data controls",
    "Export reports, transfer a backup or erase the local ledger.",
  ],
];
const image = (name) =>
  "data:image/png;base64," +
  readFileSync("reference/" + name + ".png").toString("base64");
writeFileSync(
  "../Folio-UI.html",
  `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Folio · Screen guide</title>
<style>*{box-sizing:border-box}body{background:#f3f2fb;color:#19162e;font:16px system-ui;margin:0}header,main{max-width:1220px;margin:auto;padding:30px 5%}header{padding-bottom:0}h1{font-size:clamp(32px,6vw,64px);letter-spacing:-.06em;margin:6px 0}b{color:#603be2}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(305px,100%),1fr));gap:35px}img{display:block;width:100%;border:6px solid #1b1932;border-radius:32px;box-shadow:0 14px 28px #41366b1a}h2{font-size:20px;letter-spacing:-.5px;margin:22px 0 5px}p{color:#56546c;line-height:1.6;margin:4px 0}</style>
<header><b>FOLIO &nbsp; / &nbsp; DESIGN REFERENCE 1.0</b><h1>Receipts to reports</h1><p>Actual 390 × 844 browser captures with synthetic purchases. These screens are a visual guide to the app.</p></header>
<main>${frames.map(([name, title, description], i) => `<article><img alt="${title}" src="${image(name)}"><h2><b>0${i + 1}</b> &nbsp;${title}</h2><p>${description}</p></article>`).join("")}</main></html>`,
);
