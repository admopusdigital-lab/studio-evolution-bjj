/* Painel · prontos para o grau: a cada 50 aulas desde o último grau (ou desde o início, para quem ainda não tem grau),
   o professor é avisado. Com 49 aulas, o aviso diz que a próxima é a 50ª e que o aluno já pode ser avaliado.
   Aparece no Hoje (cartão), no menu (número em Graduações), na chamada (selo no nome) e, com a permissão do
   navegador, como notificação do celular ou do computador enquanto o painel estiver aberto. */
(function () {
  var $ = P.$, esc = P.esc;
  var ULT = null, GRS = [], BLOCO = 50, ADIA_K = "evo-grau-adiado", AVISADO_K = "evo-grau-avisado";

  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  function grava(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* a última graduação de cada aluno */
  function carregar() {
    return P.todos(function (sb) { return sb.from("graduacoes").select("aluno, faixa, graus, data, nota").order("data", { ascending: false }); }).then(function (l) {
      ULT = {}; GRS = l || [];
      GRS.forEach(function (g) { if (!ULT[g.aluno]) ULT[g.aluno] = g; });
      paint();
    }).catch(function () {});
  }
  /* aulas desde o último grau: as do app depois da data do grau e as de antes do app (P.antes decide se entram) */
  P.desdeGrau = function (a) {
    if (!ULT) return null;
    var g = ULT[a.id], ref = g ? g.data : null;
    return P.pres.filter(function (p) { return p.aluno === a.id && (!ref || p.data > ref); }).length + P.antes(a, g || null);
  };
  /* o bloco de 50 em que o aluno está: 49 a 98 aulas é o 1º (a 50ª), 99 a 148 o 2º (a 100ª)... */
  function bloco(n) { return Math.floor((n + 1) / BLOCO); }
  /* prontos: chegaram a 49 aulas no bloco atual e o professor ainda não adiou este bloco */
  P.prontosGrau = function () {
    if (!ULT) return [];
    var adiado = ler(ADIA_K);
    return P.alunosDeVerdade().map(function (a) { return { a: a, n: P.desdeGrau(a) }; })
      .filter(function (x) { return x.n >= BLOCO - 1 && !(adiado[x.a.id] >= bloco(x.n)); })
      .sort(function (x, y) { return y.n - x.n || x.a.nome.localeCompare(y.a.nome); });
  };
  /* o texto de cada aluno */
  function frase(x) {
    var meta = bloco(x.n) * BLOCO;
    if (x.n === meta - 1) return "A próxima aula é a " + meta + "ª desde o " + (ULT[x.a.id] ? "último grau" : "início") + ". Já pode ser avaliado para o grau.";
    return x.n + " aulas desde o " + (ULT[x.a.id] ? "último grau" : "início") + ". Pronto para ser avaliado.";
  }
  /* o selo na chamada do Hoje */
  P.seloGrau = function (a) {
    var n = P.desdeGrau(a);
    if (n === null || n < BLOCO - 1) return "";
    var meta = bloco(n) * BLOCO;
    return ' <span class="pill-s grau" title="' + esc(frase({ a: a, n: n })) + '">' + (n === meta - 1 ? meta + "ª aula" : "Avaliar grau") + "</span>";
  };

  function paint() {
    var l = P.prontosGrau(), box = $("#hGrau"), badge = $("#bGrad");
    if (badge) { badge.hidden = !l.length; badge.textContent = l.length; }
    avisa(l);
    tela();
    if (!box) return;
    box.hidden = !l.length;
    if (!l.length) return;
    box.innerHTML = '<div class="niver-h"><span class="niver-ic" aria-hidden="true">🥋</span><div><p class="dv-k">Prontos para o grau</p><h4>' +
      (l.length === 1 ? esc(P.first(l[0].a.nome)) + " já pode ser avaliado" : l.length + " alunos já podem ser avaliados") + "</h4></div></div>" +
      '<ul class="niver-l">' + l.map(function (x) {
        return '<li><span class="av"' + Fotos.attr(x.a.foto) + ">" + P.ini(x.a.nome) + '</span><div><button class="nm-btn" type="button" data-ficha="' + x.a.id + '">' + esc(x.a.nome) +
          "</button><small>" + esc(P.beltTxt(x.a.faixa, x.a.graus)) + " · " + esc(frase(x)) + "</small></div>" +
          '<span class="tec-acts"><button class="mini-btn" type="button" data-grau-reg="' + x.a.id + '">Registrar grau</button>' +
          '<button class="mini-btn ghost" type="button" data-grau-adia="' + x.a.id + '" data-bloco="' + bloco(x.n) + '">Avaliar depois</button></span></li>';
      }).join("") + "</ul>" +
      (window.Notification && Notification.permission === "default" ? '<p class="niver-prox"><button class="nm-btn" type="button" data-grau-notif>Receber estes avisos como notificação neste aparelho</button></p>' : "");
  }

  /* notificação do sistema (celular ou computador), uma vez por aluno e bloco de 50, com o painel aberto */
  function avisa(l) {
    if (!window.Notification || Notification.permission !== "granted") return;
    var ja = ler(AVISADO_K), novos = l.filter(function (x) { return !(ja[x.a.id] >= bloco(x.n)); });
    if (!novos.length) return;
    novos.forEach(function (x) { ja[x.a.id] = bloco(x.n); });
    grava(AVISADO_K, ja);
    var t = novos.length === 1 ? P.first(novos[0].a.nome) + " já pode ser avaliado para o grau" : novos.length + " alunos já podem ser avaliados para o grau";
    var corpo = novos.slice(0, 4).map(function (x) { return P.first(x.a.nome) + ": " + frase(x); }).join("\n");
    var op = { body: corpo, icon: "img/app/icone-192.png", badge: "img/app/favicon-32.png", tag: "evo-grau" };
    var sw = navigator.serviceWorker;
    (sw && sw.getRegistration ? sw.getRegistration() : Promise.resolve(null)).then(function (r) {
      if (r && r.showNotification) return r.showNotification(t, op);
      new Notification(t, op);
    }).catch(function () { try { new Notification(t, op); } catch (e) {} });
  }

  /* "Avaliar depois": o aluno sai dos prontos até completar mais 50 aulas (fica guardado neste aparelho) */
  P.adiarGrau = function (id) {
    var a = P.porId[id], n = P.desdeGrau(a);
    if (n === null) return;
    var ad = ler(ADIA_K);
    ad[id] = bloco(n);
    grava(ADIA_K, ad);
    P.toast((a ? P.first(a.nome) : "O aluno") + " sai da lista até completar mais " + BLOCO + " aulas.");
    paint();
  };
  P.atualizarGrau = paint;
  document.addEventListener("click", function (e) {
    var b = e.target.closest("#hGrau button");
    if (!b) return;
    if (b.dataset.ficha) return P.abrirAluno(b.dataset.ficha);
    if (b.dataset.grauReg) return P.registrarGrau(b.dataset.grauReg);
    if (b.dataset.grauAdia) {
      var ad = ler(ADIA_K);
      ad[b.dataset.grauAdia] = +b.dataset.bloco;
      grava(ADIA_K, ad);
      var a = P.porId[b.dataset.grauAdia];
      P.toast((a ? P.first(a.nome) : "O aluno") + " sai da lista até completar mais " + BLOCO + " aulas.");
      return paint();
    }
    if (b.hasAttribute("data-grau-notif")) {
      Notification.requestPermission().then(function (p) {
        P.toast(p === "granted" ? "Pronto: os avisos de grau também chegam como notificação neste aparelho." : "Sem permissão do navegador: os avisos continuam aqui no painel.");
        paint();
      });
    }
  });

  /* ---------- a tela Graduações, aba Prontos: um cartão grande por aluno pronto (com a faixa e o próximo grau),
     os que estão quase lá, as últimas graduações e o tempo mínimo da IBJJF. A tabela, os filtros e o registro em
     lote continuam em painel-alunos.js: os botões daqui acionam os mesmos botões da tabela (escondida nesta aba). ---------- */
  var MIN_FAIXA = { azul: 24, roxa: 18, marrom: 12 };  /* o mesmo de painel-alunos.js: meses na faixa (adulto) */
  function meses(iso) { if (!iso) return null; var d = P.dia(iso), h = P.dia(P.hoje()); return Math.max(0, (h.getFullYear() - d.getFullYear()) * 12 + h.getMonth() - d.getMonth() - (h.getDate() < d.getDate() ? 1 : 0)); }
  function tempoTx(m) { if (m === null) return "sem data"; if (m < 1) return "menos de 1 mês"; var an = Math.floor(m / 12), r = m % 12; return (an ? an + (an === 1 ? " ano" : " anos") : "") + (an && r ? " e " : "") + (r ? r + (r === 1 ? " mês" : " meses") : ""); }
  function naFaixaDesde(a) {
    var l = GRS.filter(function (g) { return g.aluno === a.id && g.faixa === a.faixa; });
    return l.length ? l[l.length - 1].data : a.inicio || null;
  }
  function proxPasso(a) {
    var kid = P.kid(a.turma), fxs = kid ? P.FX_KD : P.FX_AD, gMax = Site.maxGraus(a.faixa, kid), i = fxs.indexOf(a.faixa);
    if ((a.graus || 0) < gMax) return { f: a.faixa, g: (a.graus || 0) + 1, tx: ((a.graus || 0) + 1) + "º grau", troca: false };
    if (i < 0 || i >= fxs.length - 1) return null;
    return { f: fxs[i + 1], g: 0, tx: "Faixa " + P.FAIXAS[fxs[i + 1]].toLowerCase(), troca: true };
  }
  function minimo(a, px) {
    if (!px || P.kid(a.turma)) return null;
    var m = null, ref = null;
    if (px.troca && MIN_FAIXA[a.faixa]) { m = MIN_FAIXA[a.faixa]; ref = naFaixaDesde(a); }
    else if (a.faixa === "preta" && !px.troca) { m = (a.graus || 0) < 3 ? 36 : 60; ref = ULT[a.id] && ULT[a.id].faixa === "preta" ? ULT[a.id].data : naFaixaDesde(a); }
    if (!m || !ref) return null;
    var feito = meses(ref);
    return feito >= m ? null : { pede: m, falta: m - feito };
  }
  function cor(f) { return Site.COR_FAIXA[Site.faixaBase(f)] || Site.COR_FAIXA.branca; }
  /* a faixa grande do cartão: o nó, a ponteira com os graus de hoje e o próximo grau em tracejado dourado */
  function faixaGrande(a, px) {
    var f = a.faixa || "branca", kid = P.kid(a.turma), c = cor(f), l = String(f).split("-")[1], ponta = f === "preta" ? "oklch(0.52 0.2 27)" : "oklch(0.17 0.006 285)";
    var g = Math.max(0, Math.min(a.graus || 0, Site.maxGraus(f, kid))), prox = px && !px.troca ? 1 : 0, n = g + prox;
    var x0 = 292, pw = 78, gw = n > 6 ? 3.2 : 6, gs = n > 6 ? 6.4 : 12, g0 = x0 + (pw - ((n - 1) * gs + gw)) / 2, t = "";
    for (var i = 0; i < n; i++) {
      var x = (g0 + i * gs).toFixed(1);
      t += i < g ? '<rect x="' + x + '" y="25" width="' + gw + '" height="34" fill="' + Site.corGrau(f, i, kid) + '"/>'
        : '<rect class="gf-prox" x="' + x + '" y="26" width="' + gw + '" height="32" rx="1" fill="none" stroke-width="2" stroke-dasharray="4 3"/>';
    }
    var tira = l ? '<rect x="8" y="38" width="384" height="8" fill="' + Site.COR_FAIXA[l] + '"/>' : "";
    var lado = ' stroke="#000" stroke-opacity=".28" stroke-width="1.2"';
    return '<svg class="gf" viewBox="0 0 400 104" aria-hidden="true" focusable="false">' +
      '<rect x="8" y="25" width="384" height="34" rx="6" fill="' + c + '"' + lado + "/>" + tira +
      '<path d="M14 33h378M14 51h378" stroke="#000" stroke-opacity=".1" stroke-dasharray="3 3"/>' +
      '<rect x="' + x0 + '" y="25" width="' + pw + '" height="34" fill="' + ponta + '"/>' + t +
      '<g transform="translate(198 60) rotate(116)"><rect x="-4" y="-14" width="50" height="28" rx="4" fill="' + c + '"' + lado + "/>" + (l ? '<rect x="-4" y="-4" width="50" height="8" fill="' + Site.COR_FAIXA[l] + '"/>' : "") + "</g>" +
      '<g transform="translate(222 60) rotate(64)"><rect x="-4" y="-14" width="46" height="28" rx="4" fill="' + c + '"' + lado + "/>" + (l ? '<rect x="-4" y="-4" width="46" height="8" fill="' + Site.COR_FAIXA[l] + '"/>' : "") + "</g>" +
      '<rect x="184" y="14" width="54" height="56" rx="13" fill="' + c + '"' + lado + "/>" +
      '<rect x="184" y="33" width="54" height="18" fill="#000" fill-opacity=".07"/><path d="M186 33h50M186 51h50" stroke="#000" stroke-opacity=".14"/>' +
      '<rect x="8" y="25" width="384" height="34" rx="6" fill="url(#gfLuz)"/><defs><linearGradient id="gfLuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient></defs></svg>';
  }
  var IC_CAL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2"/></svg>';
  var IC_REL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  function aba() { var b = $('#grAbas [aria-pressed="true"]'); return b ? b.dataset.aba : "prontos"; }
  function tela() {
    var sec = $('.dv[data-v="grad"]'), box = $("#grProntos");
    if (!sec || !box || !ULT) return;
    var k = aba(), pr = P.prontosGrau(), ids = {};
    sec.setAttribute("data-gr", k);
    pr.forEach(function (x) { ids[x.a.id] = 1; });
    /* os prontos: o cartão grande */
    box.innerHTML = k !== "prontos" ? "" : pr.map(function (x) {
      var a = x.a, px = proxPasso(a), mn = minimo(a, px), meta = bloco(x.n) * BLOCO, ck = $('#grTbl [data-ck="' + a.id + '"]');
      var fx = (P.FAIXAS[a.faixa] || Site.faixaNome(a.faixa)).toLowerCase();
      return '<article class="p1-box gr-pr" aria-labelledby="grPr-' + a.id + '"><div class="gr-pr-k"><p class="p1-k">Pronto para avaliar</p>' +
        (pr.length > 1 && ck ? '<label class="gr-pr-ck"><input type="checkbox" data-ck-p="' + a.id + '"' + (ck.checked ? " checked" : "") + (ck.disabled ? " disabled" : "") + '><span>Registrar junto</span></label>' : "") + "</div>" +
        '<div class="gr-pr-m"><span class="av" style="--anel:' + cor(a.faixa) + '"' + Fotos.attr(a.foto) + ">" + P.ini(a.nome) + "</span>" +
          '<div class="gr-pr-nm"><button class="nm-btn" type="button" id="grPr-' + a.id + '" data-ficha="' + a.id + '">' + esc(a.nome) + "</button><small>" + esc(P.turmaTx(a)) + "</small></div>" +
          '<div class="gr-pr-fx" role="img" aria-label="' + esc(P.beltTxt(a.faixa, a.graus) + (px && !px.troca ? "; o tracejado dourado é o " + px.tx : "")) + '">' + faixaGrande(a, px) + "</div></div>" +
        '<div class="gr-pr-st">' +
          '<div class="gr-st">' + IC_CAL + "<p><b>" + (x.n <= meta ? x.n + " de " + meta : x.n) + "</b><small>aulas desde o " + (ULT[a.id] ? "último grau" : "início") + "</small></p></div>" +
          '<div class="gr-st">' + IC_REL + "<p><b>" + tempoTx(meses(naFaixaDesde(a))) + "</b><small>na faixa " + esc(fx) + "</small></p></div>" +
          '<div class="gr-st gr-px"><p><small>Próximo passo:</small><b>' + (px ? esc(px.tx) : "a definir") + "</b></p></div>" +
          '<div class="gr-pr-acts">' + (px ? '<button class="mini-btn" type="button" data-p-grau="' + a.id + '">Registrar ' + esc(px.troca ? px.tx.toLowerCase() : px.tx) + "</button>" : "") +
            '<button class="mini-btn ghost" type="button" data-p-adia="' + a.id + '">Avaliar depois</button></div></div>' +
        '<p class="gr-pr-n">' + esc(frase(x)) + (mn ? ' <span class="gr-min">IBJJF pede ' + tempoTx(mn.pede) + (px && px.troca ? " na " + fx : " entre os graus") + ": faltam " + tempoTx(mn.falta) + ".</span>" : "") + "</p></article>";
    }).join("");
    /* quase lá: os 5 mais perto do próximo bloco de 50 */
    var q = P.alunosDeVerdade().filter(function (a) { return !ids[a.id]; }).map(function (a) {
      var n = P.desdeGrau(a), meta = (bloco(n) + 1) * BLOCO;
      return { a: a, n: n, meta: meta, r: n / meta };
    }).sort(function (x, y) { return y.r - x.r || x.a.nome.localeCompare(y.a.nome); });
    var qb = $("#grQuase");
    qb.hidden = k !== "prontos" || !q.length;
    qb.innerHTML = '<div class="gr-q-h"><h4 class="p1-k" id="grQuaseT">Quase lá</h4><button class="mini-btn ghost" type="button" data-p-aba="caminho">Ver os ' + q.length + " a caminho</button></div>" +
      '<ul class="gr-ql">' + q.slice(0, 5).map(function (x) {
        var a = x.a;
        return '<li><span class="av" style="--anel:' + cor(a.faixa) + '"' + Fotos.attr(a.foto) + ">" + P.ini(a.nome) + '</span><button class="nm-btn" type="button" data-ficha="' + a.id + '">' + esc(a.nome) + "</button>" +
          '<span class="gr-ql-fx">' + P.belt(a.faixa, a.graus, a.turma) + '</span><span class="gr-ql-b" aria-hidden="true"><i style="width:' + Math.round(x.r * 100) + '%"></i></span>' +
          '<span class="gr-ql-n">' + x.n + " de " + x.meta + '<span class="sr-only"> aulas</span></span></li>';
      }).join("") + "</ul>";
    /* ao lado: as últimas graduações (sem as do cadastro) e o tempo mínimo */
    var ult = GRS.filter(function (g) { return !P.doCadastro(g) && P.porId[g.aluno]; }).slice(0, 4);
    $("#grUlt").innerHTML = ult.length ? ult.map(function (g) {
      var a = P.porId[g.aluno], fx = (P.FAIXAS[g.faixa] || Site.faixaNome(g.faixa)).toLowerCase();
      return '<li><time datetime="' + esc(g.data) + '">' + P.dataBR(g.data) + '</time><div><button class="nm-btn" type="button" data-ficha="' + a.id + '">' + esc(a.nome) + "</button><small>" +
        (g.graus ? g.graus + "º grau na faixa " + fx : "Faixa " + fx) + "</small></div></li>";
    }).join("") : '<li class="gr-ult-0">Nenhum grau registrado pelo painel ainda.</li>';
    $("#grMin").innerHTML = [["azul", "2 anos"], ["roxa", "1 ano e meio"], ["marrom", "1 ano"], ["preta", "3 anos entre graus (5 do 3º em diante)"]].map(function (r) {
      return "<li>" + Site.miniFaixa(r[0], 0, false) + "<b>" + P.FAIXAS[r[0]] + "</b><span>" + r[1] + "</span></li>";
    }).join("");
  }
  /* a aba Prontos repinta junto com a tabela (painel-alunos.js refaz os botões das abas a cada pintura) */
  var telaT = null, abas = $("#grAbas");
  if (abas) new MutationObserver(function () { clearTimeout(telaT); telaT = setTimeout(tela, 30); }).observe(abas, { childList: true });
  var grSec = $('.dv[data-v="grad"]');
  if (grSec) {
    grSec.addEventListener("click", function (e) {
      var b = e.target.closest(".gr-novo button");
      if (!b) return;
      if (b.dataset.ficha) return P.abrirAluno(b.dataset.ficha);
      /* os mesmos botões da tabela: o registro e o adiamento seguem um caminho só */
      var t = b.dataset.pGrau ? $('#grTbl [data-grau="' + b.dataset.pGrau + '"]') : b.dataset.pAdia ? $('#grTbl [data-adia="' + b.dataset.pAdia + '"]') : b.dataset.pAba ? $('#grAbas [data-aba="' + b.dataset.pAba + '"]') : null;
      if (t) return t.click();
      if (b.dataset.pGrau) P.registrarGrau(b.dataset.pGrau);
      else if (b.dataset.pAdia) P.adiarGrau(b.dataset.pAdia);
    });
    grSec.addEventListener("change", function (e) {
      var c = e.target.closest("[data-ck-p]"), t = c && $('#grTbl [data-ck="' + c.dataset.ckP + '"]');
      if (!t) return;
      t.checked = c.checked;
      t.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  P.paintGrauAviso = paint;
  P.recarregarGrauAviso = carregar;
  /* um grau novo (ou dado apagado) muda a conta: recarrega junto com os alunos */
  P.aoMudarAlunos(function () { carregar(); });
  window.addEventListener("load", function () { setTimeout(carregar, 800); });
})();
