(function(){
'use strict';
console.log("Sort BARO VERSION 1.8");

let baroSessionId = null;
let baroMyColor = null;
let baroAllSymbols = {};
let baroDraggingId = null;   // ← statt baroIsDragging: merkt sich welches Element
let baroLastHash = null;
let baroLastParticipantCount = null;
  
const baropdBoardId =
  document.getElementById("PdBoardId").value;

// Namen ändern (z. B. "_v2" anhängen) = Reset bei allen Usern
const BARO_SESSION_KEY = "barometer_session_id_2";
const BARO_COLOR_KEY   = "barometer_my_color_2";

const baroColorPalette = [
    "#E41A1C", // Rot
    "#377EB8", // Blau
    "#4DAF4A", // Grün
    "#984EA3", // Violett
    "#FF7F00", // Orange
    "#A65628", // Braun
    "#F781BF", // Rosa
    "#17BECF", // Türkis
    "#BCBD22", // Gelbgrün
    "#D62728", // Dunkelrot

    "#1F77B4", // Stahlblau
    "#2CA02C", // Dunkelgrün
    "#9467BD", // Lavendel
    "#FF9896", // Hellrot
    "#8C564B", // Schokobraun
    "#E377C2", // Pink
    "#7F7F7F", // Grau
    "#AEC7E8", // Hellblau
    "#98DF8A", // Hellgrün
    "#C5B0D5", // Hellviolett

    "#FFBB78", // Apricot
    "#C49C94", // Sandbraun
    "#F7B6D2", // Hellpink
    "#9EDAE5", // Eisblau
    "#DBDB8D", // Olivgelb
    "#FF1493", // DeepPink
    "#00CED1", // DarkTurquoise
    "#7FFF00", // SpringGreen
    "#4B0082", // Indigo
    "#FFD700"  // Gold
];


function getBaroCurrentDate(){
  const n = new Date();
  return `${String(n.getDate()).padStart(2,'0')}/${String(n.getMonth()+1).padStart(2,'0')}/${n.getFullYear()}`;
}

function stableStringify(obj){
  return JSON.stringify(obj, Object.keys(obj).sort());
}

function normalizeSymbolObject(obj){
  return {
    left: +(parseFloat(obj.left).toFixed(5)),
    top:  +(parseFloat(obj.top).toFixed(5)),
    symbol: "✈",
    color: String(obj.color || "#000000"),
    sessionId: String(obj.sessionId)
  };
}

function generateStateHash(symbols){
  const ordered = Object.keys(symbols)
    .sort()
    .map(k => k + ":" + stableStringify(symbols[k]))
    .join("|");

  let hash = 0;
  for(let i = 0; i < ordered.length; i++){
    hash = (hash * 31 + ordered.charCodeAt(i)) >>> 0;
  }
  return hash;
}

  /* ──────────────────────────────────────────────────────
   Farbverwaltung (jede Farbe nur einmal)
────────────────────────────────────────────────────── */

function getColorsUsedByOthers() {

    const usedColors = new Set();

    Object.values(baroAllSymbols).forEach(symbol => {

        if (!symbol) return;
        if (!symbol.sessionId || !symbol.color) return;

        // Eigene Symbole ignorieren
        if (symbol.sessionId === baroSessionId) return;

        usedColors.add(symbol.color);
    });

    return usedColors;
}

function pickNextAvailableColor(preferredColor) {

    const usedColors = getColorsUsedByOthers();

    if (!usedColors.has(preferredColor)) {
        return preferredColor;
    }

    const startIndex =
        baroColorPalette.indexOf(preferredColor);

    for (let i = 1; i <= baroColorPalette.length; i++) {

        const idx =
            (startIndex + i) % baroColorPalette.length;

        const candidate =
            baroColorPalette[idx];

        if (!usedColors.has(candidate)) {
            return candidate;
        }
    }

    return preferredColor;
}

function ensureUniqueColor() {

    const ownSymbols =
        Object.values(baroAllSymbols)
            .filter(s => s.sessionId === baroSessionId);

    if (ownSymbols.length > 0) {
        return;
    }

    const freeColor =
        pickNextAvailableColor(baroMyColor);

    if (freeColor !== baroMyColor) {

        baroMyColor = freeColor;

        localStorage.setItem(
            BARO_COLOR_KEY,
            baroMyColor
        );

        $("#symbol-display")
            .css("color", baroMyColor);
    }
}
  
function initializeSession(){
  baroSessionId = localStorage.getItem(BARO_SESSION_KEY);
  if(!baroSessionId){
    baroSessionId = "user_" + Date.now() + "_" + Math.random().toString(36).substr(2,9);
    localStorage.setItem(BARO_SESSION_KEY, baroSessionId);
  }

  let savedColor = localStorage.getItem(BARO_COLOR_KEY);
  if(!savedColor){
    savedColor = baroColorPalette[Math.floor(Math.random() * baroColorPalette.length)];
    localStorage.setItem(BARO_COLOR_KEY, savedColor);
  }
  baroMyColor = savedColor;
$("#symbol-display")
  .text("✈")
  .css("color", baroMyColor);
  
  $("#symbol-display")
  .css("cursor","pointer")
  .attr("title","Farbe wechseln")
  .off("click")
.on("click", function () {

    const ownSymbols =
        Object.values(baroAllSymbols)
            .filter(s => s.sessionId === baroSessionId);

    if (ownSymbols.length > 0) {

        alert(
            "Bitte zuerst deine Symbole entfernen, bevor du die Farbe wechselst."
        );

        return;
    }

    const usedColors = getColorsUsedByOthers();

    let currentIndex =
        baroColorPalette.indexOf(baroMyColor);

    let nextColor = baroMyColor;

    for (let i = 1; i <= baroColorPalette.length; i++) {

        const idx =
            (currentIndex + i) %
            baroColorPalette.length;

        const candidate =
            baroColorPalette[idx];

        if (!usedColors.has(candidate)) {

            nextColor = candidate;
            break;
        }
    }

    baroMyColor = nextColor;

    localStorage.setItem(
        BARO_COLOR_KEY,
        baroMyColor
    );

    $("#symbol-display")
        .stop(true, true)
        .css("color", baroMyColor)
        .fadeOut(80)
        .fadeIn(80);
});
}  
function saveAllSymbols(){

  const state = {
    date: getBaroCurrentDate(),
    "comment-59269":
      "__BARO__" + JSON.stringify(baroAllSymbols)
  };

  $.ajax({
    type: "POST",
    url: "/PdBoard/AddStaticTeambaroResult",
    data: {
      pdBoardId: baropdBoardId,
      happy: 0,
      normal: 0,
      sad: 0,
      locked: false,
      chkPlace: JSON.stringify(state)
    }
  });
}

function createTripleCounter(){

  if($("#baroTripleCount").length){
    return;
  }

  $("#session-info-left").append(
    '<span id="baroTripleCount" ' +
    'style="margin-left:20px;color:#003366;font-size:16px;font-weight:bold;">' +
    '| 👥 0' +
    '</span>'
  );

}

function updateTripleSetCounter() {
    try {
        const sessions = new Set();

        Object.values(baroAllSymbols).forEach(symbol => {
            if (symbol && symbol.sessionId) {
                sessions.add(String(symbol.sessionId));
            }
        });

        const count = sessions.size;
        const $counter = $("#baroTripleCount");

        $counter.html(" | 👥 " + count);

        // Beim ersten Laden keine Animation
        if (baroLastParticipantCount !== null) {

            if (count > baroLastParticipantCount) {

                $counter
                    .stop(true, true)
                    .css({
                        color: "#0a8f08",
                        transform: "scale(1.4)"
                    })
                    .animate({ opacity: 0.6 }, 100)
                    .animate({ opacity: 1 }, 100);

                setTimeout(function () {
                    $counter.css({
                        color: "",
                        transform: "scale(1)"
                    });
                }, 400);

            } else if (count < baroLastParticipantCount) {

                $counter
                    .stop(true, true)
                    .css({
                        color: "#d62828",
                        transform: "scale(1.4)"
                    })
                    .animate({ opacity: 0.6 }, 100)
                    .animate({ opacity: 1 }, 100);

                setTimeout(function () {
                    $counter.css({
                        color: "",
                        transform: "scale(1)"
                    });
                }, 400);
            }
        }

        baroLastParticipantCount = count;

    } catch (err) {
        console.error("updateTripleSetCounter", err);
    }
}
 
function createSymbolElement(id, symbol, leftRel, topRel, ownerSessionId, color){
  const $c = $("#container");
  const w = $c.width();
  const h = $c.height();

  const $s = $(`<div class="stern">${symbol}</div>`)
    .attr("id", id)
    .attr("data-session", ownerSessionId)
    .css({
      left:  (leftRel * w) + "px",
      top:   (topRel  * h) + "px",
      color: color
    });

  if(ownerSessionId === baroSessionId){
    $s.addClass("my-symbol");
  } else {
    $s.addClass("other-symbol");
  }

  $c.append($s);

if(ownerSessionId === baroSessionId){

  new $.ui.draggable({

    containment: "#container",

    start: function(){
      baroDraggingId = id;
    },

    stop: function(e, ui){

      baroDraggingId = null;

      const w2 = $("#container").width();
      const h2 = $("#container").height();

      baroAllSymbols[id] = {
        left: +(ui.position.left / w2).toFixed(5),
        top: +(ui.position.top / h2).toFixed(5),
        symbol: "✈",
        color: baroMyColor,
        sessionId: baroSessionId
      };

      saveAllSymbols();
    }

  }, $s[0]);
}

  return $s;
}

function addMySymbols(){
  const existing = Object.values(baroAllSymbols)
    .filter(s => s.sessionId === baroSessionId);

  if(existing.length >= 3){
    alert("Du hast bereits 3 Symbole!");
    return;
  }

  const $c = $("#container");
  const CW = $c.width(), CH = $c.height();
ensureUniqueColor();
  for(let i = 0; i < 3; i++){
    const id   = baroSessionId + "_stern_" + Date.now() + "_" + i;
    const left = +((100 + i * 80) / CW).toFixed(5);
    const top  = +(100 / CH).toFixed(5);

    createSymbolElement(id, "✈", left, top, baroSessionId, baroMyColor);
    baroAllSymbols[id] = { left, top, symbol: "✈", color: baroMyColor, sessionId: baroSessionId };
  }
  updateTripleSetCounter();
  saveAllSymbols();
}

function removeMySymbols(){
  $(`.stern[data-session="${baroSessionId}"]`).remove();
  for(const key of Object.keys(baroAllSymbols)){
    if(baroAllSymbols[key].sessionId === baroSessionId){
      delete baroAllSymbols[key];
    }
  }
  updateTripleSetCounter();
  saveAllSymbols();
}

function clearAllSymbols(){
  if(confirm("Wirklich ALLES löschen?")){
    $(".stern").remove();
    baroAllSymbols = {};
    updateTripleSetCounter();
    saveAllSymbols();
  }
}

/* ──────────────────────────────────────────────────────
   KERNFIX: Inkrementelles Update statt Full-Re-Render
────────────────────────────────────────────────────── */
function applySymbolDiff(normalized){
  const $container = $("#container");
  const w = $container.width();
  const h = $container.height();

  const incomingKeys = new Set(Object.keys(normalized));
  const existingKeys = new Set(
    $(".stern").map(function(){ return this.id; }).get()
  );

  // 1. Entferne Symbole die nicht mehr da sind (aber NIE das gezogene)
  for(const key of existingKeys){
    if(!incomingKeys.has(key) && key !== baroDraggingId){
      $("#" + key).remove();
    }
  }

  // 2. Neue hinzufügen oder bestehende Position aktualisieren
  for(const [key, val] of Object.entries(normalized)){
    const isMine = val.sessionId === baroSessionId;
    const $existing = $("#" + key);

    if($existing.length === 0){
      // Neues Symbol → erstellen
      createSymbolElement(key, "✈", val.left, val.top, val.sessionId, val.color);
    } else {
      // Bestehendes Symbol: Position nur updaten wenn NICHT gerade gezogen
      if(key !== baroDraggingId){
        $existing.css({
          left:  (val.left * w) + "px",
          top:   (val.top  * h) + "px",
          color: val.color
        });
      }
    }
  }

  // Lokalen State synchronisieren (das gezogene Element auslassen)
  for(const [key, val] of Object.entries(normalized)){
    if(key !== baroDraggingId){
      baroAllSymbols[key] = val;
    }
  }
  for(const key of Object.keys(baroAllSymbols)){
    if(!incomingKeys.has(key) && key !== baroDraggingId){
      delete baroAllSymbols[key];
    }
  }
  updateTripleSetCounter();
}

function loadAllSymbols(){
  $.ajax({
    type: "GET",
    url: "/PdBoard/GetTeamBaroChkPlace",
    data: { pdBoardId: baropdBoardId },
    success: function(resp){
      if(!resp) return;

      let data;
      try { data = JSON.parse(resp); } catch { return; }

if(!data) return;

if(data.date !== getBaroCurrentDate()) return;

const raw = data["comment-59269"];

if(!raw || typeof raw !== "string") return;

const match = raw.match(/__BARO__(.*)$/s);

if(!match) return;

let symbols;

try{
  symbols = JSON.parse(match[1]);
}
catch(e){
  return;
}

const normalized = {};

for(const key of Object.keys(symbols).sort()){
  normalized[key] = normalizeSymbolObject(symbols[key]);
}

      // Hash ohne das gezogene Element berechnen
      const hashable = {};
      for(const [k, v] of Object.entries(normalized)){
        if(k !== baroDraggingId) hashable[k] = v;
      }
      const newHash = generateStateHash(hashable);
      if(newHash === baroLastHash) return;
      baroLastHash = newHash;

      applySymbolDiff(normalized);
      ensureUniqueColor();
    }
  });
}

$(document).ready(function(){
  initializeSession();
  createTripleCounter();
updateTripleSetCounter();
  $("#addMyStarsBtn").click(addMySymbols);
  $("#removeMyStarsBtn").click(removeMySymbols);
  $("#clearAllBtn").click(clearAllSymbols);
  loadAllSymbols();
});

// Poll läuft immer – das Diff überspringt intern das gezogene Element
setInterval(loadAllSymbols, 1000);

})();
