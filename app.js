// Generador pseudoaleatorio con semilla (Mulberry32) para resultados reproducibles
function createRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cumples(k, rng) {
  const lista = [];
  for (let i = 0; i < k; i++) {
    lista.push(Math.floor(rng() * 365) + 1);
  }
  return lista;
}

function hayCoincidencia(lista) {
  return lista.length !== new Set(lista).size;
}

function duplicadosDe(lista) {
  const conteo = {};
  const dups = new Set();
  for (const d of lista) {
    conteo[d] = (conteo[d] || 0) + 1;
    if (conteo[d] > 1) dups.add(d);
  }
  return dups;
}

function proporcionCoincidencia(k, N, rng) {
  let conteo = 0;
  const muestras = [];
  for (let i = 0; i < N; i++) {
    const m = cumples(k, rng);
    if (i < 10) muestras.push(m); // guardamos las primeras 10 para mostrar
    if (hayCoincidencia(m)) conteo++;
  }
  return { prob: conteo / N, muestras };
}

function probTeorica(k, dias = 365) {
  if (k > dias) return 1.0;
  let prodDistintas = 1.0;
  for (let i = 0; i < k; i++) {
    prodDistintas *= (dias - i) / dias;
  }
  return 1.0 - prodDistintas;
}

// Referencias DOM
const semillaInput = document.getElementById("semilla");
const kRange = document.getElementById("k-range");
const kInput = document.getElementById("k-input");
const kLabel = document.getElementById("k-label");
const nInput = document.getElementById("n-input");
const btnRun = document.getElementById("btn-run");
const statusMsg = document.getElementById("status-msg");

let chartInstance = null;

// Sincronizar slider e input numérico de k
function syncK(val) {
  const k = Math.min(50, Math.max(1, parseInt(val, 10) || 1));
  kRange.value = k;
  kInput.value = k;
  kLabel.textContent = k;
  document.querySelectorAll(".k-val").forEach((el) => (el.textContent = k));
  return k;
}

kRange.addEventListener("input", () => syncK(kRange.value));
kInput.addEventListener("input", () => syncK(kInput.value));

// Plugin para dibujar las líneas de referencia (k=23, p=0.5) y anotaciones (23, 40, 50)
const refLinesPlugin = {
  id: "refLines",
  afterDatasetsDraw(chart) {
    const { ctx, chartArea: { left, right, top, bottom }, scales: { x, y } } = chart;
    ctx.save();

    // Línea horizontal y = 0.5
    const yHalf = y.getPixelForValue(0.5);
    ctx.strokeStyle = "#3ddc84";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, yHalf);
    ctx.lineTo(right, yHalf);
    ctx.stroke();

    // Línea vertical x = 23 (índice 22)
    const x23 = x.getPixelForValue(22);
    ctx.strokeStyle = "#ff5a5f";
    ctx.beginPath();
    ctx.moveTo(x23, top);
    ctx.lineTo(x23, bottom);
    ctx.stroke();

    // Anotaciones en k = 23, 40, 50
    ctx.setLineDash([]);
    ctx.fillStyle = "#f3f4ff";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    const data = chart.data.datasets[0].data;
    for (const kp of [23, 40, 50]) {
      const idx = kp - 1;
      const val = data[idx];
      ctx.fillText(val.toFixed(2), x.getPixelForValue(idx), y.getPixelForValue(val) - 10);
    }
    ctx.restore();
  }
};

function renderChart(probabilidades, kUsuario) {
  const ctx = document.getElementById("birthdayChart").getContext("2d");
  const labels = Array.from({ length: 50 }, (_, i) => i + 1);
  const teoricas = labels.map((k) => probTeorica(k));

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Probabilidad estimada (simulación)",
          data: probabilidades,
          borderColor: "#8b5cf6",
          backgroundColor: "rgba(139, 92, 246, 0.15)",
          pointRadius: (c) => (c.dataIndex === kUsuario - 1 ? 6 : 2.5),
          pointBackgroundColor: (c) => (c.dataIndex === kUsuario - 1 ? "#ffb400" : "#8b5cf6"),
          borderWidth: 2,
          tension: 0.2
        },
        {
          label: "Probabilidad teórica",
          data: teoricas,
          borderColor: "#00c2cb",
          borderDash: [4, 4],
          pointRadius: 0,
          borderWidth: 1.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          title: { display: true, text: "Número de personas en el grupo (k)", color: "#b0b5d9" },
          ticks: { color: "#b0b5d9" },
          grid: { color: "rgba(255,255,255,0.06)" }
        },
        y: {
          min: 0,
          max: 1.05,
          title: { display: true, text: "Probabilidad estimada", color: "#b0b5d9" },
          ticks: { color: "#b0b5d9" },
          grid: { color: "rgba(255,255,255,0.06)" }
        }
      },
      plugins: {
        legend: { labels: { color: "#f3f4ff" } }
      }
    },
    plugins: [refLinesPlugin]
  });
}

function ejecutarSimulacion() {
  const kUsuario = syncK(kInput.value);
  const N = parseInt(nInput.value, 10) || 1000;
  const rawSeed = semillaInput.value.trim();

  let rng;
  if (rawSeed !== "") {
    const seedNum = parseInt(rawSeed, 10);
    rng = createRNG(seedNum);
    statusMsg.textContent = `✔️ Semilla fijada en ${seedNum}. Resultados reproducibles.`;
  } else {
    rng = Math.random;
    statusMsg.textContent = "🎲 Usando una semilla aleatoria.";
  }

  const probabilidades = [];
  let muestrasUsuario = [];

  for (let k = 1; k <= 50; k++) {
    const { prob, muestras } = proporcionCoincidencia(k, N, rng);
    probabilidades.push(prob);
    if (k === kUsuario) muestrasUsuario = muestras;
  }

  const probSim = probabilidades[kUsuario - 1];
  const probTeo = probTeorica(kUsuario);
  const diff = probSim - probTeo;

  document.getElementById("metric-sim").textContent = `${probSim.toFixed(4)} (${(probSim * 100).toFixed(2)}%)`;
  document.getElementById("metric-teo").textContent = `${probTeo.toFixed(4)} (${(probTeo * 100).toFixed(2)}%)`;
  document.getElementById("metric-diff").textContent = `${diff >= 0 ? "+" : ""}${diff.toFixed(4)}`;

  // Mostrar 10 ejemplos
  const samplesList = document.getElementById("samples-list");
  samplesList.innerHTML = "";
  muestrasUsuario.forEach((m, i) => {
    const coincide = hayCoincidencia(m);
    const dups = duplicadosDe(m);
    const numsHTML = m
      .map((n) => (dups.has(n) ? `<span class="dup">${n}</span>` : n))
      .join(", ");

    const div = document.createElement("div");
    div.className = `sample-item ${coincide ? "match" : "no-match"}`;
    div.innerHTML = `
      <div class="sample-head">
        <span>Muestra ${String(i + 1).padStart(2, "0")}</span>
        <span>${coincide ? "✅ Hay coincidencia" : "❌ No hay coincidencia"}</span>
      </div>
      <div class="sample-nums">[${numsHTML}]</div>
    `;
    samplesList.appendChild(div);
  });

  // Llenar tabla 1..50
  const tbody = document.getElementById("prob-table-body");
  tbody.innerHTML = "";
  probabilidades.forEach((p, idx) => {
    const kTab = idx + 1;
    const pTeo = probTeorica(kTab);
    const tr = document.createElement("tr");
    if (kTab === kUsuario) tr.className = "highlight";
    tr.innerHTML = `
      <td>${kTab}</td>
      <td>${(p * 100).toFixed(2)}%</td>
      <td>${(pTeo * 100).toFixed(2)}%</td>
    `;
    tbody.appendChild(tr);
  });

  renderChart(probabilidades, kUsuario);
}

// Cargar el código Python original en el visor
document.getElementById("python-source").textContent = `import random as rd
import matplotlib.pyplot as plt

N = 1000

def cumples(k):
    return [rd.randint(1, 365) for _ in range(k)]

def hay_coincidencia(lista):
    return len(lista) != len(set(lista))

def proporcion_coincidencia(k, N):
    conteo = 0
    muestras = []
    for _ in range(N):
        m = cumples(k)
        muestras.append(m)
        if hay_coincidencia(m):
            conteo += 1
    return conteo / N, muestras

def prob_teorica(k, dias=365):
    if k > dias:
        return 1.0
    prod_distintas = 1.0
    for i in range(k):
        prod_distintas *= (dias - i) / dias
    return 1.0 - prod_distintas`;

btnRun.addEventListener("click", ejecutarSimulacion);
window.addEventListener("DOMContentLoaded", ejecutarSimulacion);
