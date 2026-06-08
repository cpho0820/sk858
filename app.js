const dealers = ["加達汽車", "榮騰汽車", "奧迪汽車", "裕益汽車", "裕昌汽車"];
const kinds = [
  { key: "new", label: "新車" },
  { key: "transfer", label: "轉保" },
];
const weekdayNames = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

const yearInput = document.querySelector("#yearInput");
const monthInput = document.querySelector("#monthInput");
const tableHead = document.querySelector("#tableHead");
const tableBody = document.querySelector("#tableBody");
const tableFoot = document.querySelector("#tableFoot");
const dealerSummaryGrid = document.querySelector("#dealerSummaryGrid");
const monthNewTotal = document.querySelector("#monthNewTotal");
const monthTransferTotal = document.querySelector("#monthTransferTotal");
const monthGrandTotal = document.querySelector("#monthGrandTotal");
const sendLineButton = document.querySelector("#sendLine");
const exportCsvButton = document.querySelector("#exportCsv");
const clearMonthButton = document.querySelector("#clearMonth");

const now = new Date();
let state = {};

function storageKey(year, month) {
  return `car-insurance-tracker:${year}-${String(month).padStart(2, "0")}`;
}

function loadState() {
  const raw = localStorage.getItem(storageKey(currentYear(), currentMonth()));
  state = raw ? JSON.parse(raw) : {};
}

function saveState() {
  localStorage.setItem(storageKey(currentYear(), currentMonth()), JSON.stringify(state));
}

function currentYear() {
  return Number(yearInput.value);
}

function currentMonth() {
  return Number(monthInput.value);
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function visibleDayRange(year, month) {
  const totalDays = daysInMonth(year, month);
  const selectedMonth = new Date(year, month - 1, 1);
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const isCurrentMonth =
    year === now.getFullYear() &&
    month === now.getMonth() + 1;

  if (selectedMonth > currentMonth) {
    return { start: 1, end: 0 };
  }

  if (!isCurrentMonth) {
    return { start: 1, end: totalDays };
  }

  const end = Math.min(now.getDate(), totalDays);
  return { start: Math.max(1, end - 4), end };
}

function statePath(day, dealer, kind) {
  return `${day}.${dealer}.${kind}`;
}

function getCount(day, dealer, kind) {
  return Number(state[statePath(day, dealer, kind)] || 0);
}

function normalizeCount(value) {
  const rawValue = String(value).trim();
  if (rawValue.includes("-")) return 0;
  const onlyDigits = rawValue.replace(/[^\d]/g, "");
  if (onlyDigits === "") return 0;
  return Math.max(0, Number(onlyDigits) || 0);
}

function setCount(day, dealer, kind, value) {
  const numericValue = normalizeCount(value);
  const key = statePath(day, dealer, kind);
  if (numericValue === 0) {
    delete state[key];
  } else {
    state[key] = numericValue;
  }
  saveState();
  renderTotals();
  return numericValue;
}

function createCell(tag, text, className) {
  const cell = document.createElement(tag);
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function renderMonthOptions() {
  monthInput.replaceChildren();
  for (let month = 1; month <= 12; month += 1) {
    const option = document.createElement("option");
    option.value = String(month);
    option.textContent = `${month} 月`;
    monthInput.append(option);
  }
}

function renderHeader() {
  tableHead.replaceChildren();

  const firstRow = document.createElement("tr");
  firstRow.append(createCell("th", "日期"));
  firstRow.append(createCell("th", "星期"));

  dealers.forEach((dealer) => {
    const th = createCell("th", dealer);
    th.colSpan = 2;
    firstRow.append(th);
  });

  const dailyTotal = createCell("th", "每日合計");
  dailyTotal.colSpan = 2;
  firstRow.append(dailyTotal);

  const secondRow = document.createElement("tr");
  secondRow.append(createCell("th", ""));
  secondRow.append(createCell("th", ""));

  [...dealers, "每日合計"].forEach(() => {
    kinds.forEach((kind) => secondRow.append(createCell("th", kind.label)));
  });

  tableHead.append(firstRow, secondRow);
}

function renderBody() {
  tableBody.replaceChildren();
  const year = currentYear();
  const month = currentMonth();
  const { start, end } = visibleDayRange(year, month);

  for (let day = start; day <= end; day += 1) {
    const row = document.createElement("tr");
    row.dataset.day = String(day);
    const date = new Date(year, month - 1, day);
    const isToday =
      year === now.getFullYear() &&
      month === now.getMonth() + 1 &&
      day === now.getDate();

    if (isToday) row.classList.add("today-row");

    row.append(createCell("td", `${month}/${day}`, "date-cell"));
    row.append(createCell("td", weekdayNames[date.getDay()], "weekday-cell"));

    dealers.forEach((dealer) => {
      kinds.forEach((kind) => {
        const cell = document.createElement("td");
        const input = document.createElement("input");
        input.className = "count-input";
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.inputMode = "numeric";
        input.pattern = "\\d*";
        input.value = getCount(day, dealer, kind.key) || "";
        input.dataset.day = String(day);
        input.dataset.dealer = dealer;
        input.dataset.kind = kind.key;
        input.setAttribute("aria-label", `${month}/${day} ${dealer} ${kind.label}`);
        cell.append(input);
        row.append(cell);
      });
    });

    row.append(createCell("td", "0", "total-cell daily-new"));
    row.append(createCell("td", "0", "total-cell daily-transfer"));
    tableBody.append(row);
  }
}

function renderFooter() {
  tableFoot.replaceChildren();
  const row = document.createElement("tr");
  const label = createCell("th", "當月合計");
  label.colSpan = 2;
  row.append(label);

  dealers.forEach((dealer) => {
    kinds.forEach((kind) => {
      const cell = createCell("td", "0");
      cell.dataset.footerDealer = dealer;
      cell.dataset.footerKind = kind.key;
      row.append(cell);
    });
  });

  row.append(createCell("td", "0", "footer-new-total"));
  row.append(createCell("td", "0", "footer-transfer-total"));
  tableFoot.append(row);
}

function calculateTotals() {
  const totalDays = daysInMonth(currentYear(), currentMonth());
  const dealerTotals = Object.fromEntries(
    dealers.map((dealer) => [dealer, { new: 0, transfer: 0, total: 0 }])
  );
  const dailyTotals = {};
  const monthTotals = { new: 0, transfer: 0, total: 0 };

  for (let day = 1; day <= totalDays; day += 1) {
    dailyTotals[day] = { new: 0, transfer: 0 };

    dealers.forEach((dealer) => {
      kinds.forEach((kind) => {
        const count = getCount(day, dealer, kind.key);
        dealerTotals[dealer][kind.key] += count;
        dailyTotals[day][kind.key] += count;
        monthTotals[kind.key] += count;
      });
      dealerTotals[dealer].total =
        dealerTotals[dealer].new + dealerTotals[dealer].transfer;
    });
  }

  monthTotals.total = monthTotals.new + monthTotals.transfer;
  return { dealerTotals, dailyTotals, monthTotals };
}

function renderDealerSummary(dealerTotals) {
  dealerSummaryGrid.replaceChildren();
  dealers.forEach((dealer) => {
    const card = document.createElement("article");
    card.className = "dealer-card";
    card.innerHTML = `
      <h3>${dealer}</h3>
      <div class="dealer-stats">
        <div><span>新車</span><strong>${dealerTotals[dealer].new}</strong></div>
        <div><span>轉保</span><strong>${dealerTotals[dealer].transfer}</strong></div>
        <div><span>合計</span><strong>${dealerTotals[dealer].total}</strong></div>
      </div>
    `;
    dealerSummaryGrid.append(card);
  });
}

function renderTotals() {
  const { dealerTotals, dailyTotals, monthTotals } = calculateTotals();

  tableBody.querySelectorAll("tr").forEach((row) => {
    const day = Number(row.dataset.day);
    row.querySelector(".daily-new").textContent = dailyTotals[day].new;
    row.querySelector(".daily-transfer").textContent = dailyTotals[day].transfer;
  });

  tableFoot.querySelectorAll("[data-footer-dealer]").forEach((cell) => {
    const dealer = cell.dataset.footerDealer;
    const kind = cell.dataset.footerKind;
    cell.textContent = dealerTotals[dealer][kind];
  });

  tableFoot.querySelector(".footer-new-total").textContent = monthTotals.new;
  tableFoot.querySelector(".footer-transfer-total").textContent = monthTotals.transfer;

  monthNewTotal.textContent = monthTotals.new;
  monthTransferTotal.textContent = monthTotals.transfer;
  monthGrandTotal.textContent = monthTotals.total;
  renderDealerSummary(dealerTotals);
}

function renderAll() {
  loadState();
  renderHeader();
  renderBody();
  renderFooter();
  renderTotals();
}

function escapeCsv(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function buildLineMessage() {
  const { dealerTotals, monthTotals } = calculateTotals();
  const lines = [
    `每月車險報價台數紀錄表`,
    `${currentYear()} 年 ${currentMonth()} 月統計`,
    `新車：${monthTotals.new} 台`,
    `轉保：${monthTotals.transfer} 台`,
    `合計：${monthTotals.total} 台`,
    "",
    "各車商加總：",
  ];

  dealers.forEach((dealer) => {
    const total = dealerTotals[dealer];
    lines.push(`${dealer}：新車 ${total.new} 台、轉保 ${total.transfer} 台、合計 ${total.total} 台`);
  });

  return lines.join("\n");
}

async function sendLineSummary() {
  const message = buildLineMessage();
  const lineUrl = `https://line.me/R/share?text=${encodeURIComponent(message)}`;
  const opened = window.open(lineUrl, "_blank", "noopener,noreferrer");

  if (!opened) {
    await navigator.clipboard?.writeText(message);
    window.alert("瀏覽器封鎖了 LINE 視窗，已先把統計文字複製到剪貼簿。");
  }
}

function exportCsv() {
  const rows = [];
  const header = ["日期", "星期"];
  dealers.forEach((dealer) => {
    header.push(`${dealer}-新車`, `${dealer}-轉保`);
  });
  header.push("每日新車合計", "每日轉保合計");
  rows.push(header);

  const { dailyTotals } = calculateTotals();
  const year = currentYear();
  const month = currentMonth();
  const totalDays = daysInMonth(year, month);

  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, month - 1, day);
    const row = [`${month}/${day}`, weekdayNames[date.getDay()]];
    dealers.forEach((dealer) => {
      row.push(getCount(day, dealer, "new"), getCount(day, dealer, "transfer"));
    });
    row.push(dailyTotals[day].new, dailyTotals[day].transfer);
    rows.push(row);
  }

  const csv = "\ufeff" + rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `車險報價台數紀錄_${year}_${String(month).padStart(2, "0")}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function clearMonth() {
  const confirmed = window.confirm(`確定清空 ${currentYear()} 年 ${currentMonth()} 月的所有輸入資料？`);
  if (!confirmed) return;
  state = {};
  saveState();
  renderAll();
}

function init() {
  renderMonthOptions();
  yearInput.value = String(now.getFullYear());
  monthInput.value = String(now.getMonth() + 1);
  renderAll();

  yearInput.addEventListener("change", renderAll);
  monthInput.addEventListener("change", renderAll);
  tableBody.addEventListener("keydown", (event) => {
    if (!event.target.matches(".count-input")) return;
    if (["-", "+", "e", "E", "."].includes(event.key)) {
      event.preventDefault();
    }
  });
  tableBody.addEventListener("input", (event) => {
    if (!event.target.matches(".count-input")) return;
    const { day, dealer, kind } = event.target.dataset;
    const normalized = setCount(Number(day), dealer, kind, event.target.value);
    event.target.value = normalized || "";
  });
  tableBody.addEventListener("paste", (event) => {
    if (!event.target.matches(".count-input")) return;
    const text = event.clipboardData.getData("text");
    if (/[^\d]/.test(text)) {
      event.preventDefault();
      event.target.value = normalizeCount(text) || "";
      event.target.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  sendLineButton.addEventListener("click", sendLineSummary);
  exportCsvButton.addEventListener("click", exportCsv);
  clearMonthButton.addEventListener("click", clearMonth);
}

init();
