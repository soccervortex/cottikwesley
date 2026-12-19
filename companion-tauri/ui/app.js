const inv = (c, a) => window.__TAURI__.core.invoke(c, a);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let games = [];
async function refresh() {
  games = await inv("detect_games");
  document.getElementById("games").innerHTML = games.length ? games.map(g => `<div class="card"><span>${esc(g.name)} <span class="m">${esc(g.store)} · ${esc(g.loader)}</span></span><span class="m">${esc(g.install_dir)}</span></div>`).join("") : '<p class="m">No supported games found (Steam and Epic are checked).</p>';
  document.getElementById("g").innerHTML = games.map(g => `<option value="${esc(g.slug)}" data-loader="${esc(g.loader)}">${esc(g.name)}</option>`).join("");
  const ps = await inv("list_profiles", { game: null });
  document.getElementById("profiles").innerHTML = ps.map(p => `<div class="card"><span>${esc(p.name)} <span class="m">${esc(p.game)} · ${p.mods.length} mods</span></span><span><button data-a="${esc(p.game)}|${esc(p.id)}">Activate</button> <button data-d="${esc(p.game)}|${esc(p.id)}">Delete</button></span></div>`).join("") || '<p class="m">No profiles yet.</p>';
}
document.getElementById("f").onsubmit = async e => { e.preventDefault(); const s = document.getElementById("g"); try { await inv("create_profile", { game: s.value, name: document.getElementById("n").value, loader: s.selectedOptions[0].dataset.loader }); document.getElementById("n").value = ""; } catch (x) { alert(x); } refresh(); };
document.getElementById("profiles").onclick = async e => { const t = e.target; try { if (t.dataset.a) { const [g, id] = t.dataset.a.split("|"); alert((await inv("activate_profile", { game: g, id })) + " mods activated"); } if (t.dataset.d) { const [g, id] = t.dataset.d.split("|"); await inv("delete_profile", { game: g, id }); } } catch (x) { alert(x); } refresh(); };
refresh();
