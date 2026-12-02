/* App · Ao vivo (piloto): a câmera do tatame, só para quem o professor liberou no painel (Câmeras).
   O app pergunta ao banco pela função camera_ao_vivo(). Quem não está na lista recebe "nada" e não vê cartão nenhum.
   Quem está vê um cartão no Início, que abre a tela Ao vivo (uma tela do app, com a barra de baixo):
   - no ar: o vídeo com o nome da câmera, a hora, o nome de quem assiste por cima, o tempo de aula e o aviso de privacidade;
   - fechada: quando a câmera abre, quanto falta e as próximas transmissões.
   O vídeo toca sem som. O endereço do vídeo só chega enquanto a câmera está no ar. O que toca o vídeo está em vivo.js. */
(function () {
  "use strict";
  if (!window.Acesso || !Acesso.real || !window.Vivo) return;   /* na demonstração não há câmera */
  var hero = document.getElementById("apHero"), tela = document.querySelector('.ap-view[data-view="aovivo"]');
  if (!hero || !tela) return;
  var TURMA_DE = { "Kids 1": "kids1", "Kids 2": "kids2", "Adulto": "adulto" };
  var DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  var AULA_MIN = 60;   /* minutos de cada aula, como no resto do sistema */
  var D = null, card = null, sess = null, tentando = false, parou = false, pollT = null, relT = null, trava = null, montada = false, aberta = false, eraNoAr = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function hora(ts) { var d = new Date(ts); return d.getHours() + "h" + (d.getMinutes() ? two(d.getMinutes()) : ""); }
  function dia(x) { return x.k === 0 ? "Hoje" : x.k === 1 ? "Amanhã" : DIAS[new Date(x.ini).getDay()]; }
  function avisa(t) { if (window.EvoApp && EvoApp.toast) EvoApp.toast(t); }
  function familia() { return window.EvoApp && EvoApp.familia ? EvoApp.familia() : []; }
  /* de quem é a aula: os nomes da família que treinam naquela turma ("do Pedro", "da Ana", "de Ana e Pedro") */
  function deQuem(tk) {
    var l = familia().filter(function (a) { return a.turma === tk; });
    if (!l.length) return "";
    if (l.length === 1) return (l[0].artigo === "a" ? "da " : l[0].artigo === "o" ? "do " : "de ") + l[0].nome;
    return "de " + l.map(function (a) { return a.nome; }).join(" e ");
  }
  function nomes(tk) { return familia().filter(function (a) { return a.turma === tk; }).map(function (a) { return a.nome; }).join(" e "); }

  /* as próximas aulas com câmera, pela grade do Studio e pelas turmas que o professor escolheu */
  function transmissoes(max) {
    var grade = (window.Site && Site.GRADE) || [], tur = (D && D.turmas) || {}, agora = Date.now(), ab = D && D.abre5 === false ? 0 : 5 * 60000, l = [];
    for (var k = 0; k < 8; k++) {
      var d = new Date(); d.setDate(d.getDate() + k);
      grade.forEach(function (c) {
        var tk = TURMA_DE[c.n];
        if (!tk || !tur[tk] || c.d.indexOf(d.getDay()) < 0) return;
        var p = c.t.split(":"), ini = new Date(d); ini.setHours(+p[0], +p[1], 0, 0);
        if (ini.getTime() - ab <= agora) return;
        l.push({ n: c.n, tk: tk, ini: ini.getTime(), abre: ini.getTime() - ab, k: k });
      });
    }
    return l.sort(function (a, b) { return a.abre - b.abre; }).slice(0, max);
  }
  /* a aula que está no ar agora (da turma que a câmera informa): de quando até quando */
  function noAr() {
    if (!D || !D.turma) return null;
    var grade = (window.Site && Site.GRADE) || [], agora = new Date(), t = agora.getTime(), achou = null;
    grade.forEach(function (c) {
      if (String(D.turma).indexOf(c.n) < 0 || c.d.indexOf(agora.getDay()) < 0) return;
      var p = c.t.split(":"), ini = new Date(agora); ini.setHours(+p[0], +p[1], 0, 0);
      var i = ini.getTime(), f = i + AULA_MIN * 60000;
      if (t >= i - 6 * 60000 && t < f && (!achou || i > achou.ini)) achou = { ini: i, fim: f, tk: TURMA_DE[c.n] };
    });
    return achou;
  }
  function falta(ms) {
    var m = Math.max(1, Math.round(ms / 60000));
    if (m >= 48 * 60) return "em " + Math.round(m / 1440) + " dias";
    if (m >= 60) return "em " + Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
    return "em " + m + " min";
  }

  /* ---------- o cartão no Início ---------- */
  function pintaCartao() {
    if (!D) { if (card) { card.remove(); card = null; } return; }
    if (!card) {
      card = document.createElement("div");
      card.className = "ap-card ap-cam"; card.id = "apCam";
      card.innerHTML = '<p class="ap-lb gold"><span>Câmera do tatame</span><span class="ap-cam-vivo" id="apCamVivo" hidden>ao vivo</span></p>' +
        /* a "tela" não mostra imagem da câmera (ela só existe na tela Ao vivo): é o atalho grande para abrir, com o nome da câmera */
        '<div class="ap-cam-tela" id="apCamTela" aria-hidden="true" hidden><span class="ap-cam-nome" id="apCamNome"></span><span class="pl"><svg viewBox="0 0 24 24" focusable="false"><use href="#i-tri"/></svg></span></div>' +
        '<div class="ap-cam-r"><div class="ap-cam-x"><p class="ap-cam-t" id="apCamT"></p><p class="ap-sub" id="apCamS"></p></div>' +
        '<button class="ap-btn" type="button" id="apCamVer"><svg class="ic" aria-hidden="true" focusable="false"><use href="#i-tri"/></svg><span id="apCamVerT">Assistir</span></button></div>';
      hero.insertAdjacentElement("afterend", card);
      $("apCamVer").addEventListener("click", abrir);
      $("apCamTela").addEventListener("click", abrir);
    }
    var t, s, px = transmissoes(1)[0];
    /* no cartão, a frase curta; a regra inteira (quem vê, quando, sem som, sem gravação) está na tela Ao vivo */
    if (D.ao_vivo) { t = (D.turma || "Aula") + " no ar agora"; s = "Sem som e sem gravação."; }
    else if (D.pausada) { t = "Transmissão pausada"; s = "O professor pausou a câmera. Ela volta quando ele retomar."; }
    else { t = "Fora do ar"; s = px ? "Próxima transmissão: " + px.n + ", " + dia(px).toLowerCase() + " às " + hora(px.ini) + "." : "Sem transmissão prevista na grade."; }
    card.classList.toggle("on", !!D.ao_vivo);
    $("apCamVivo").hidden = !D.ao_vivo;
    $("apCamT").textContent = t;
    $("apCamS").textContent = s;
    $("apCamVer").classList.toggle("ghost", !D.ao_vivo);
    $("apCamVerT").textContent = D.ao_vivo ? "Assistir" : "Ver a câmera";
    $("apCamTela").hidden = !D.ao_vivo;
    $("apCamNome").textContent = D.nome || "Tatame";
  }

  /* ---------- a tela Ao vivo ---------- */
  var IC = {
    cadeado: '<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-lock"/></svg>',
    relogio: '<svg class="ic" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    volta: '<svg class="ic" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    escudo: '<svg class="ic" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 3l7 2.8v5.4c0 4.4-2.9 8.2-7 9.8-4.1-1.6-7-5.4-7-9.8V5.8z"/></svg>',
    mudo: '<svg class="ic" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg>',
    cheia: '<svg class="ic" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 9V5h4M20 15v4h-4M16 5h4v4M8 19H4v-4"/></svg>'
  };
  function monta() {
    if (montada) return;
    montada = true;
    /* a tela pode rolar sem ter botão nenhum (câmera fechada): ela mesma recebe o foco do teclado */
    tela.tabIndex = 0;
    tela.innerHTML = '<div class="ap-vv">' +
      '<div class="ap-vv-h"><button class="ap-vv-back" type="button" id="apVvBack" aria-label="Voltar ao Início">' + IC.volta + "</button>" +
        '<div class="ap-vv-tt"><div class="ap-vv-tr"><h2 class="ap-hi" id="apVvT" tabindex="-1">Ao vivo</h2><span class="ap-vv-pill" id="apVvPill" hidden><i aria-hidden="true"></i>Ao vivo</span></div>' +
        '<p class="ap-vv-sub" id="apVvSub"></p></div></div>' +
      /* no ar */
      '<div id="apVvOn" hidden>' +
        '<div class="ap-vv-lugar" id="apVvLugar"><div class="ap-vv-v" id="apVvV"><video id="apVvVideo" muted playsinline aria-label="Imagem ao vivo do tatame"></video>' +
          '<span class="ap-vv-tag" id="apVvCam"></span><span class="ap-vv-tag rel" id="apVvRel" aria-hidden="true"></span>' +
          '<span class="ap-vv-marca" id="apVvMarca" aria-hidden="true"></span><p class="ap-vv-msg" id="apVvMsg" role="status"></p>' +
          '<span class="ap-vv-ctl"><span class="ap-vv-b" role="img" aria-label="A transmissão não tem som">' + IC.mudo + "</span>" +
          '<button class="ap-vv-b" type="button" id="apVvCheia" aria-label="Virar a tela e ver o vídeo deitado">' + IC.cheia + "</button></span>" +
          '<button class="ap-vv-volta" type="button" id="apVvVolta" hidden>Voltar ao normal</button></div></div>' +
      "</div>" +
      /* fechada */
      '<div id="apVvOff" hidden>' +
        '<div class="ap-vv-lock">' + IC.cadeado + '<p id="apVvLockT"></p></div>' +
        '<p class="ap-vv-quando" id="apVvQ"></p><p class="ap-vv-em" id="apVvEm"></p>' +
        '<div id="apVvProxW"><p class="ap-lb ap-vv-lb">Próximas transmissões</p><ul class="ap-vv-prox" id="apVvProx"></ul></div>' +
        '<p class="ap-vv-nota">A transmissão fica aberta só durante a aula.</p>' +
      "</div>" +
      '<div class="ap-vv-priv"><span aria-hidden="true">' + IC.escudo + '</span><p>Só quem o professor liberou vê esta câmera, e só no horário da aula. Sem som. Nada é gravado.</p></div>' +
      /* no ar: a hora em que a aula termina, quanto falta e uma linha fina com o andamento da aula */
      '<div class="ap-vv-tempo" id="apVvTempo" hidden><span class="ap-vv-ti" aria-hidden="true">' + IC.relogio + '</span><span id="apVvFeito"></span><span id="apVvFalta"></span>' +
        '<span class="ap-vv-bar" id="apVvBarW" aria-hidden="true"><i id="apVvBar"></i></span></div>' +
      "</div>";
    $("apVvCheia").addEventListener("click", deitar);
    $("apVvBack").addEventListener("click", function () { if (window.EvoApp && EvoApp.ir) EvoApp.ir("inicio"); });
    $("apVvVolta").addEventListener("click", levantar);
    /* a imagem chegou, ou mudou de formato (o celular-câmera foi virado): a caixa acompanha */
    ["loadedmetadata", "resize"].forEach(function (ev) { $("apVvVideo").addEventListener(ev, forma); });
    window.addEventListener("resize", forma);
    document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && deitada === "tela") levantar(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && deitada) levantar(); });
  }
  /* A caixa do vídeo toma a forma da imagem que chega, e a imagem aparece sempre inteira (nunca cortada):
     deitada (o normal, com o celular-câmera deitado) ocupa a largura; em pé, fica com a altura que cabe na tela, centrada */
  function forma() {
    var v = $("apVvVideo"), l = $("apVvLugar");
    if (!v || !l) return;
    var w = v.videoWidth, h = v.videoHeight;
    l.style.width = ""; l.style.height = ""; l.classList.remove("empe");
    if (!w || !h) return;                                   /* sem imagem ainda: a caixa fica 16:9 */
    var W = l.clientWidth, r = Math.max(0.45, Math.min(2.4, w / h));
    if (!W) return;
    if (r >= 1) { l.style.height = Math.round(W / r) + "px"; return; }
    var H = Math.min(Math.round(W / r), Math.round(tela.clientHeight * 0.6));
    l.classList.add("empe");
    l.style.height = H + "px"; l.style.width = Math.round(H * r) + "px";
  }
  function pinta() {
    if (!montada) return;
    var vivo = !!(D && D.ao_vivo), on = $("apVvOn"), off = $("apVvOff");
    on.hidden = !vivo; off.hidden = vivo;
    $("apVvPill").hidden = !vivo;
    if (vivo) {
      var a = noAr(), agora = Date.now(), dq = a ? deQuem(a.tk) : "";
      $("apVvSub").textContent = (D.turma || "Aula") + " · " + (D.nome || "Tatame") + (dq ? " · aula " + dq : "");
      $("apVvCam").textContent = D.nome || "Tatame";
      var h = new Date(); $("apVvRel").textContent = two(h.getHours()) + ":" + two(h.getMinutes());
      var nome = (Acesso.sessao() || {}).nome || "", marca = $("apVvMarca");
      marca.textContent = nome; marca.hidden = !D.marca || !nome;
      $("apVvTempo").hidden = !a;
      if (a) {
        var feito = Math.round((agora - a.ini) / 60000), resta = Math.max(0, Math.round((a.fim - agora) / 60000));
        $("apVvFeito").textContent = feito < 1 ? "A aula já vai começar" : "A aula termina às " + hora(a.fim);
        $("apVvFalta").textContent = resta === 1 ? "falta 1 min" : "faltam " + resta + " min";
        $("apVvBar").style.width = Math.max(0, Math.min(100, (agora - a.ini) / (a.fim - a.ini) * 100)).toFixed(1) + "%";
      }
      return;
    }
    $("apVvTempo").hidden = true;
    var l = D ? transmissoes(3) : [], px = l[0];
    $("apVvSub").textContent = D && D.pausada ? "O professor pausou a transmissão." : "A câmera do tatame está fechada agora.";
    var dq2 = px ? deQuem(px.tk) : "";
    $("apVvLockT").textContent = D && D.pausada ? "A câmera volta quando o professor retomar" : px ? "A câmera abre na aula " + (dq2 || "de " + px.n) : "Sem transmissão prevista na grade";
    $("apVvQ").hidden = $("apVvEm").hidden = $("apVvProxW").hidden = !px;
    if (px) {
      $("apVvQ").textContent = dia(px) + ", " + hora(px.ini);
      $("apVvEm").textContent = falta(px.abre - Date.now());
      $("apVvProx").innerHTML = l.map(function (x) { var n = nomes(x.tk); return "<li><b>" + dia(x) + ", " + hora(x.ini) + "</b><span>" + esc(x.n) + (n ? " · " + esc(n) : "") + "</span></li>"; }).join("");
    }
  }

  /* virar a tela: o app é travado em pé, então o vídeo deita sozinho e ocupa o celular inteiro.
     No Android, tela cheia de verdade com a tela girada. Onde isso não existe (iPhone), a caixa do vídeo sai da área
     ampliada do app, vai para a página e gira por estilo; "Voltar ao normal" devolve a caixa ao lugar. */
  var deitada = "";
  function deitar() {
    if (deitada) return;
    var caixa = $("apVvV"), volta = $("apVvVolta"), video = $("apVvVideo");
    function porEstilo() {
      deitada = "estilo";
      document.body.appendChild(caixa); caixa.classList.add("solta");
      document.documentElement.classList.add("ap-vivo-on");
      volta.hidden = false; volta.focus();
      var p = video.play(); if (p && p.catch) p.catch(function () {});
    }
    var so = screen.orientation;
    if (caixa.requestFullscreen && so && so.lock) {
      caixa.requestFullscreen().then(function () { return so.lock("landscape"); }).then(function () { deitada = "tela"; volta.hidden = false; }, function () {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
        porEstilo();
      });
    } else porEstilo();
  }
  function levantar() {
    if (!deitada) return;
    var era = deitada, caixa = $("apVvV"), video = $("apVvVideo"); deitada = "";
    $("apVvVolta").hidden = true;
    if (era === "tela") { try { screen.orientation.unlock(); } catch (e) {} if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {}); }
    else {
      caixa.classList.remove("solta"); $("apVvLugar").appendChild(caixa);
      document.documentElement.classList.remove("ap-vivo-on");
      var p = video.play(); if (p && p.catch) p.catch(function () {});
    }
    var b = $("apVvCheia"); if (b && aberta) b.focus();
  }
  function msg(t) { var m = $("apVvMsg"); if (!m) return; m.textContent = t || ""; m.hidden = !t; }
  function acorda() { if (navigator.wakeLock && !trava) navigator.wakeLock.request("screen").then(function (w) { trava = w; w.addEventListener("release", function () { if (trava === w) trava = null; }); }).catch(function () {}); }
  function dorme() { var w = trava; trava = null; if (w) { try { w.release(); } catch (e) {} } }
  function para() { var s = sess; sess = null; if (s) { try { s.parar(); } catch (e) {} } }
  function conectar() {
    if (!aberta || sess || tentando || !D || !D.ao_vivo || !D.assistir_url) return;
    var video = $("apVvVideo");
    tentando = true; msg("Conectando…");
    Vivo.assistir(D.assistir_url, video, { aoCair: function () { sess = null; msg("A transmissão caiu. Tentando voltar…"); setTimeout(consulta, 3000); } }).then(function (s) {
      tentando = false;
      if (!aberta) { s.parar(); return; }
      sess = s;
      var some = function () { video.removeEventListener("playing", some); if (sess === s) msg(""); };
      video.addEventListener("playing", some);
      if (video.videoWidth > 0) some();
    }, function (e) {
      tentando = false;
      msg(e.tipo === "fora-do-ar" ? "A câmera saiu do ar." : e.tipo === "sem-rede" ? "Sem internet. Tentando de novo…" : "Não deu para abrir o vídeo. Tentando de novo…");
    });
  }
  /* o cartão do Início abre a tela; o app troca de tela e avisa (evento evo-tela) */
  function abrir() {
    if (!D) return;
    monta(); pinta();
    if (window.EvoApp && EvoApp.ir) EvoApp.ir("aovivo");
  }
  function entrou() {
    if (aberta) return;
    if (!D) { if (window.EvoApp && EvoApp.ir) EvoApp.ir("inicio"); return; }
    monta(); aberta = true; eraNoAr = !!D.ao_vivo;
    pinta(); forma(); tela.scrollTop = 0;
    var t = $("apVvT"); if (t) { try { t.focus({ preventScroll: true }); } catch (e) {} }
    if (D.ao_vivo) { acorda(); conectar(); }
    clearInterval(relT); relT = setInterval(pinta, 15000);
    ritmo();
  }
  function saiu() {
    if (!aberta) return;
    aberta = false;
    levantar(); para(); dorme();
    clearInterval(relT); relT = null;
    msg("");
    ritmo();
  }
  document.addEventListener("evo-tela", function (e) { if (e.detail === "aovivo") entrou(); else saiu(); });

  /* ---------- a consulta ao banco ---------- */
  function consulta() {
    if (parou) return;
    Acesso.cliente().then(function (sb) { return sb.rpc("camera_ao_vivo"); }).then(function (r) {
      if (r.error) {
        /* banco sem a função (atualização pendente): não insiste nesta visita */
        if (/PGRST202|42883|404/.test((r.error.code || "") + " " + (r.status || "")) || /camera_ao_vivo/.test(r.error.message || "")) parou = true;
        return;
      }
      D = r.data && typeof r.data.ao_vivo === "boolean" ? r.data : null;
      pintaCartao();
      if (aberta) {
        if (!D) { if (window.EvoApp && EvoApp.ir) EvoApp.ir("inicio"); return; }
        if (!D.ao_vivo) {
          if (eraNoAr) { levantar(); para(); dorme(); avisa(D.pausada ? "O professor pausou a transmissão." : "A transmissão terminou."); }
        } else { acorda(); if (!sess) conectar(); }
        eraNoAr = !!D.ao_vivo;
        pinta();
      }
      ritmo();
    }).catch(function () {});
  }
  /* quem está na lista é consultado a cada 20 segundos (10 com a tela Ao vivo aberta) enquanto o app está na frente;
     quem não está só é consultado ao abrir o app e ao voltar para ele */
  function ritmo() {
    clearInterval(pollT); pollT = null;
    if (!D || parou || document.hidden) return;
    pollT = setInterval(consulta, aberta ? 10000 : 20000);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { clearInterval(pollT); pollT = null; return; }
    if (aberta && D && D.ao_vivo) acorda();
    consulta();
  });
  document.addEventListener("evo-grade", function () { pintaCartao(); pinta(); });
  window.addEventListener("pagehide", function () { if (sess) { try { sess.parar(); } catch (e) {} } });
  consulta();
})();
