import { createAudio } from "./audio.ts";
import { MathUtils, Vector3 } from "three";
import "./style.css";
import { grades } from "./config.js";
import { makeScene } from "./scene.js";
import { currentRecord, newRound, saveRecord, sortFruit, stainFruit } from "./game.ts";
import { ringContact, stopRingAtContact } from "./collision.ts";
import { makeFruit, measureMesh, randomShape } from "./fruit.js";
var stage = document.querySelector(`#stage`),
  overlay = document.querySelector(`#overlay`),
  hint = document.querySelector(`#hint`),
  feedback = document.querySelector(`#feedback`),
  scoreOutput = document.querySelector(`#score`),
  timeOutput = document.querySelector(`#time`),
  timeBar = document.querySelector(`#time-bar`),
  pauseButton = document.querySelector(`#pause`),
  view;
try {
  view = makeScene(stage, document.querySelector(`#labels`));
  runGame();
} catch (e) {
  console.error(e);
  overlay.innerHTML = `<div class="panel"><h2>3D 表示を開始できません</h2><p>WebGL 2 に対応した Safari や Chrome で開き直してください。</p></div>`;
}
function runGame() {
  let phase = `title`,
    resumePhase = `play`,
    unlimited = false,
    playStart = 0,
    pausedAt = 0,
    deadline = 0,
    remaining = 3e4,
    round = newRound(),
    guestRecord = currentRecord(),
    drag = null,
    fruit,
    bruised = !1,
    born = 0,
    drop = null,
    noticeUntil = 0,
    worldX = new Vector3(1, 0, 0),
    worldY = new Vector3(0, 1, 0);
  const sound = createAudio(document.querySelector("#sound"), () => performance.now() - playStart);
  view.renderer.domElement.addEventListener(`webglcontextlost`, (t) => {
    t.preventDefault();
    (phase === `play` || phase === `countdown`) && pauseGame();
    overlay.innerHTML = `<div class="panel"><h2>3D 表示が中断されました</h2><p>ページを再読み込みして再開してください。</p><div class="actions"><button class="action primary" data-action="reload">再読み込み</button></div></div>`;
  });
  let settling = new Map();
  function panel(e, t = !1) {
    overlay.classList.toggle(`cover`, t);
    overlay.innerHTML = e ? `<div class="panel">${e}</div>` : ``;
  }
  function button(e, t, n = !1) {
    return `<button class="action${n ? ` primary` : ``}" data-action="${t}">${e}</button>`;
  }
  function setPhase(t) {
    if (t === "play") sound.play(performance.now() - playStart, unlimited);
    else sound.stop();
    timeOutput.previousElementSibling.textContent = unlimited ? "無制限" : "残り";
    timeBar.hidden = unlimited;
    phase = t;
    document.body.dataset.phase = t;
    pauseButton.disabled = t !== `play` && t !== `countdown`;
  }
  function showTitle() {
    view.cartons.forEach(box => box.pile.clear());
    unlimited = false;
    setPhase(`title`);
    updateHud(3e4);
    panel(
      `<h1><span>梅しごと</span>UmeSort</h1><p>完熟の南高梅を、傷つけずに選果。</p>
      <div class="record">30秒のハイスコア　${guestRecord ?? `―`}</div>
      <div class="actions">${button("30秒モード", "start", true)}${button("無制限モード", "unlimited")}${button(`遊び方`, `help`)}</div>`,
      !0,
    );
  }
  function showHelp() {
    setPhase(`help`);
    panel(`<div class="help-content" tabindex="0" role="region" aria-label="遊び方の本文">
      <section>
        <h2>梅の選果とは</h2>
        <p>収穫した梅を、大きさや品質ごとに仕分ける作業のことです。</p>
        <p>梅の大きさを測る道具の一つに、直径の異なる輪を使った「選果リング」があります。</p>
        <p>あなたも梅農家になって、完熟した南高梅を傷つけないように、できるだけ多くの梅を仕分けましょう！</p>
        <p>30秒モードではハイスコアに挑戦できます。無制限モードでは時間を気にせず遊べます。一時停止から「終了して結果を見る」を選ぶと、選果数や正答率を確認できます。</p>
      </section>
      <section>
        <h2>遊び方</h2>
        <ol class="help-steps">
          <li><h3>梅を観察しよう</h3><p>作業台の何もない場所をドラッグすると、梅を自由に回転させることができます。</p></li>
          <li><h3>梅の大きさを測ろう</h3><p>選果リングをつかみ、梅の左右から通してみましょう。梅が通る最も小さなリングが、その梅のサイズです。</p></li>
          <li><h3>梅を仕分けよう</h3><p>梅をドラッグして、測定したサイズと同じ出荷箱に入れましょう。慣れてきたら、目測だけで仕分けることもできます。</p></li>
          <li><h3>梅を傷つけないように注意！</h3><p>完熟した梅はとてもデリケートです。小さなリングを無理に押し込むと、梅が傷ついてしまいます。</p></li>
        </ol>
      </section>
      <section>
        <h2 id="help-score-title">得点ルール</h2>
        <table class="help-scores" aria-labelledby="help-score-title"><tbody>
          <tr><th scope="row">正しい箱に仕分ける</th><td class="positive">＋100点</td></tr>
          <tr><th scope="row">間違った箱に仕分ける</th><td class="negative">−100点</td></tr>
          <tr><th scope="row">梅を傷つける</th><td class="negative">−25点</td></tr>
        </tbody></table>
        <p>速さと正確さ、そして丁寧さで高得点を目指そう！</p>
      </section>
      <section>
        <h2>ゲームについて</h2>
        <p>このゲームは梅の選果を題材にしています。実際の選果方法や出荷規格とは異なる場合があります。</p>
        <p>ハイスコアと音声設定は、お使いのブラウザのローカルストレージに保存します。</p>
        <p>結果画面の「Xで結果をシェア」を押すと、成績とゲームのURLを入れた投稿画面が開きます。投稿前に編集できます。</p>
      </section>
    </div><div class="actions help-footer">${button(`戻る`, `title`, !0)}</div>`);
  }
  function spawn(e) {
    fruit && (view.scene.remove(fruit.mesh), fruit.dispose());
    fruit = makeFruit(randomShape());
    fruit.mesh.position.set(0, 46, 0);
    view.scene.add(fruit.mesh);
    bruised = !1;
    born = e;
  }
  function updateHud(e) {
    let t = Math.min(1, Math.max(0, e / 3e4)),
      n = String(round.score),
      r = unlimited ? "∞" : (Math.ceil(Math.max(0, e) / 100) / 10).toFixed(1);
    scoreOutput.value !== n && (scoreOutput.value = n);
    timeOutput.value !== r && (timeOutput.value = r);
    timeOutput.classList.toggle(`urgent`, !unlimited && e > 0 && e < 6e3);
    timeBar.style.transform = `scaleX(${t})`;
  }
  function start(endless = false) {
    view.cartons.forEach(box => box.pile.clear());
    unlimited = endless;
    sound.unlock();
    let e = performance.now();
    cancelDrag();
    round = newRound();
    drop = null;
    settling.clear();
    view.arrangeRings(!0);
    feedback.value = ``;
    spawn(e);
    setPhase(`countdown`);
    sound.effect("count");
    deadline = e + 3e3;
    updateHud(3e4);
    overlay.classList.remove(`cover`);
    overlay.innerHTML = `<div class="count">3</div>`;
  }
  function pauseGame() {
    (phase === `play` || phase === `countdown`) &&
      ((resumePhase = phase),
      (pausedAt = performance.now()),
      (remaining = Math.max(0, deadline - pausedAt)),
      cancelDrag(),
      drop && (drop.land(), (drop = null), spawn(performance.now())),
      setPhase(`paused`),
      panel(
        `<h2>一時停止</h2><div class="actions">${button(`つづける`, `resume`, !0)}${unlimited && resumePhase === "play" ? button("終了して結果を見る", "finish") : ""}${button(`タイトルへ戻る`, `title`)}</div>`,
      ));
  }
  function resume() {
    sound.unlock();
    const now = performance.now();
    if (resumePhase === "play") playStart += now - pausedAt;
    deadline = now + remaining;
    setPhase(resumePhase);
    resumePhase === `play`
      ? panel(``)
      : (overlay.innerHTML = `<div class="count"></div>`);
  }
  view.onResize(() => {
    cancelDrag();
    settling.clear();
    view.arrangeRings(!1);
  });
  overlay.addEventListener(`click`, (e) => {
    switch (e.target.closest(`button[data-action]`)?.dataset.action) {
      case `start`:
        start();
        break;
      case "unlimited":
        start(true);
        break;
      case "finish":
        finishRound();
        break;
      case `help`:
        showHelp();
        break;
      case `resume`:
        resume();
        break;
      case `title`:
        ((round = newRound()),
          (drop = null),
          (feedback.value = ``),
          spawn(performance.now()),
          showTitle());
        break;
      case `reload`:
        location.reload();
    }
  });
  pauseButton.addEventListener(`click`, pauseGame);
  document.addEventListener(`visibilitychange`, () => {
    if (document.hidden) { pauseGame(); sound.stop(); }
  });
  window.addEventListener(`blur`, pauseGame);
  document.addEventListener(`keydown`, (t) => {
    t.key === `Escape` && (phase === `paused` ? resume() : pauseGame());
  });
  function cue(e, t) {
    feedback.value = e;
    feedback.dataset.kind = t;
    noticeUntil = performance.now() + 1120;
  }
  function cancelDrag() {
    drag?.kind === `ring` &&
      (function (e) {
        let { model: t, rim: n } = view.rings[e];
        n.material.emissive.setHex(0);
        settling.set(e, {
          start: performance.now(),
          from: t.position.clone(),
          pose: t.quaternion.clone(),
        });
        view.updateRingLabel(e);
      })(drag.index);
    drag?.kind === `fruit` && fruit.mesh.position.set(0, 46, 0);
    drag = null;
    stage.removeAttribute(`data-gesture`);
    view.hoverBox(-1);
    hint.hidden = !0;
    delete stage.dataset.ringBlocked;
  }
  let machine = stage.closest(`.machine`);
  for (let e of [`contextmenu`, `selectstart`, `dragstart`])
    machine.addEventListener(e, (e) => e.preventDefault());
  function placeFruit(e, t, n) {
    let r = view.pointerAt(t, n, 51);
    fruit.mesh.position.set(r.x + e.offsetX, 51, r.z + e.offsetZ);
    let i = view.targetBox(t, n);
    i !== e.box && ((e.box = i), view.hoverBox(i));
  }
  function liftProgress(e, t) {
    let n = MathUtils.clamp((t - e.began) / 145, 0, 1);
    return n * n * (3 - 2 * n);
  }
  function placeRing(e, t) {
    let { rim: n, radius: r } = view.rings[e.index],
      a = grades[e.index].max / 2,
      o = liftProgress(e, t),
      l = e.pointerX + e.offsetX * (1 - o),
      u =
        e.pointerY +
        MathUtils.lerp(e.offsetY, -view.ringGripOffset(e.index, !0), o),
      d = view.ringPointerAt(l, u, r),
      f = e.position,
      p = (t, n) => ringContact(e.measurement, f.y - 46, f.z, t, n, a),
      m = stopRingAtContact(f.x, d.x, p);
    f.x = m.position;
    let h = f.y - 46,
      g = f.z,
      _ = d.y - f.y,
      v = d.z - f.z,
      y = stopRingAtContact(0, +(Math.hypot(_, v) > 1e-7), (t, n) =>
        ringContact(
          e.measurement,
          h + _ * t,
          g + v * t,
          f.x,
          f.x,
          a,
          h + _ * n,
          g + v * n,
        ),
      );
    y.position > 0 &&
      ((f.y += _ * y.position),
      (f.z += v * y.position),
      m.contact >= 0 &&
        ((m = stopRingAtContact(f.x, d.x, p)), (f.x = m.position)));
    let b = view.project(1, 0, 0).x - view.project(0, 0, 0).x,
      x = m.contact < 0 || !e.moved || o < 1 ? 0 : Math.abs(d.x - f.x) * b;
    const blocked = m.contact >= 0 || y.contact >= 0;
    if (blocked && e.moved && o === 1 && !e.wasBlocked && x < 32 && t - e.lastContact > 180) {
      sound.effect("contact");
      e.lastContact = t;
    }
    e.wasBlocked = blocked;
    stage.dataset.ringBlocked = String(blocked);
    x >= 32 &&
      !bruised &&
      ((bruised = !0),
      stainFruit(round),
      sound.effect("bruise"),
      fruit.bruise(m.contact),
      cue(`打ち身 −25`, `bad`));
    n.material.emissive.setHex(x >= 12 ? 7551765 : 0);
    e.gripAimReady = o === 1;
    (function (e, t) {
      let { model: n, radius: r } = view.rings[e.index],
        i = e.position,
        a = liftProgress(e, t),
        o = Math.hypot(i.x, i.y - 46, i.z) < r + 31;
      n.quaternion.slerpQuaternions(e.pose, view.heldPose, o ? 1 : a);
      e.moved ? n.position.copy(i) : n.position.lerpVectors(e.grabbed, i, a);
      n.position.y = Math.max(n.position.y, view.ringFloor(e.index));
      view.updateRingLabel(e.index, !0);
    })(e, t);
  }
  function release(t, r) {
    if (drag?.id !== t.pointerId) return;
    if (
      !r &&
      phase === `play` &&
      performance.now() < deadline &&
      drag.kind === `ring` &&
      drag.moved
    ) {
      let e = view.local(t.clientX, t.clientY),
        n = view.onTable(e.x, e.y - view.ringGripOffset(drag.index, !1)),
        r = view.resolvePlacement(drag.index, n);
      r && (view.rings[drag.index].parked = r);
      sound.effect("place");
    }
    let a = -1;
    !r &&
      phase === `play` &&
      performance.now() < deadline &&
      drag.kind === `fruit` &&
      (t.clientX !== drag.startX || t.clientY !== drag.startY) &&
      (placeFruit(drag, t.clientX, t.clientY), (a = drag.box));
    let c = a >= 0 ? fruit.mesh.position.clone() : null;
    if ((cancelDrag(), c)) {
      const landing = view.cartons[a].pile.prepare();
      drop = {
        start: performance.now(),
        from: c,
        ...landing,
        scale: landing.diameter.divideScalar(fruit.shape.diameter),
      };
      fruit.mesh.position.copy(c);
      const t = sortFruit(round, fruit.shape.diameter, a);
      sound.effect(t ? "correct" : "wrong");
      cue(t ? `正解 +100` : `サイズ違い −100`, t ? `ok` : `bad`);
    }
  }
  function finishRound() {
    cancelDrag();
    setPhase("result");
    sound.effect("finish");
    updateHud(0);
    feedback.value = "";
    if (!unlimited) {
      guestRecord = Math.max(saveRecord(round.score), guestRecord ?? round.score);
    }
    const count = round.correct + round.wrong;
    const accuracy = count ? `${Math.round(round.correct / count * 100)}%` : "―";
    panel(`<h2>${unlimited ? "無制限モードの結果" : "選果結果"}</h2><dl class="stats">
      <dt class="total">最終スコア</dt><dd class="total" id="result-score">${round.score}</dd>
      <dt>選果数</dt><dd>${count}</dd><dt>正解</dt><dd>${round.correct}</dd>
      <dt>不正解</dt><dd>${round.wrong}</dd><dt>正答率</dt><dd>${accuracy}</dd>
      <dt>打ち身</dt><dd>${round.bruised}</dd>
      ${unlimited ? "" : `<dt>ハイスコア</dt><dd>${guestRecord}</dd>`}</dl>
      <div class="actions">${button("もう一度", unlimited ? "unlimited" : "start", true)}<a class="action share" target="_blank" rel="noopener noreferrer">Xで結果をシェア</a>${button("タイトルへ戻る", "title")}</div>`);
    const intent = new URL("https://twitter.com/intent/tweet");
    intent.searchParams.set("text", `完熟梅の選果ゲーム「UmeSort」
${unlimited ? "無制限" : "30秒"}モードで${round.score}点！
${count}個中${round.correct}個正解。打ち身は${round.bruised}個。
#UmeSort`);
    intent.searchParams.set("url", document.querySelector('link[rel="canonical"]').href);
    overlay.querySelector(".share").href = intent.href;
  }
  function frame(t) {
    if ((requestAnimationFrame(frame), phase === `countdown`)) {
      let e = deadline - t;
      if (e <= 0) {
        playStart = deadline;
        deadline = unlimited ? Infinity : playStart + 30000;
        setPhase("play");
        sound.effect("begin");
        panel("");
      }
      else {
        let t = String(Math.ceil(e / 1e3));
        if (overlay.firstElementChild && overlay.firstElementChild.textContent !== t) {
          if (overlay.firstElementChild.textContent) sound.effect("count");
          overlay.firstElementChild.textContent = t;
        }
      }
    }
    if (phase === `play`) {
      let e = deadline - t;
      if (e <= 0) finishRound();
      else updateHud(e);
    }
    sound.update();
    drag?.kind === `ring` && !drag.gripAimReady && placeRing(drag, t);
    for (let [e, n] of settling) {
      let { model: r, parked: i } = view.rings[e],
        a = Math.min(1, Math.max(0, (t - n.start) / 210)),
        o = 1 - (1 - a) ** 3;
      r.quaternion.slerpQuaternions(n.pose, view.parkedPose, o);
      r.position.set(
        MathUtils.lerp(n.from.x, i.x, o),
        Math.max(
          MathUtils.lerp(n.from.y, view.parkedHeight, o),
          view.ringFloor(e),
        ),
        MathUtils.lerp(n.from.z, i.z, o),
      );
      view.updateRingLabel(e);
      a >= 1 && settling.delete(e);
    }
    if (drop) {
      let e = Math.min(1, (t - drop.start) / 320);
      fruit.mesh.position.lerpVectors(drop.from, drop.to, e * e);
      fruit.mesh.scale.setScalar(1).lerp(drop.scale, e);
      e >= 1 && (drop.land(), (drop = null), spawn(t));
    } else {
      let e = Math.min(1, Math.max(0, (t - born) / 200));
      fruit.mesh.scale.setScalar(0.72 + (1 - (1 - e) ** 3) * 0.28);
    }
    t >= noticeUntil && feedback.value && (feedback.value = ``);
    view.contactShade.position.x = fruit.mesh.position.x;
    view.contactShade.position.z = fruit.mesh.position.z;
    view.contactShade.material.opacity = Math.max(
      0.19,
      0.67 - fruit.mesh.position.y * 0.009,
    );
    view.contactShade.scale.setScalar(fruit.shape.diameter / 40);
    view.renderer.render(view.scene, view.camera);
  }
  // Cancel WebKit's native long press only on the play surface.
  // Pointer Events still drive dragging. Leave panel scrolling and buttons alone.
  stage.addEventListener("touchstart", (event) => {
    if (phase === "play" && event.cancelable && event.target instanceof HTMLCanvasElement) {
      event.preventDefault();
    }
  }, { passive: false });
  stage.addEventListener(`pointerdown`, (t) => {
    if (
      !t.isPrimary ||
      t.button !== 0 ||
      !(function () {
        let t = performance.now();
        return (
          phase === `play` && t < deadline && drag === null && drop === null
        );
      })()
    )
      return;
    let r = t.target,
      i = r.closest(`.ring-label`);
    if (!i && r !== view.renderer.domElement) return;
    let { clientX: a, clientY: c, pointerId: d } = t;
    if (!i && view.hitsFruit(a, c, fruit.mesh)) {
      let e = view.pointerAt(a, c, 51);
      drag = {
        id: d,
        kind: `fruit`,
        startX: a,
        startY: c,
        offsetX: -e.x,
        offsetZ: -e.z,
        box: -1,
      };
      fruit.mesh.position.y = 51;
      born = performance.now() - 200;
      fruit.mesh.scale.setScalar(1);
      sound.effect("lift");
      stage.dataset.gesture = `lift`;
      hint.textContent = `下の箱の上で指を離す`;
      hint.hidden = !1;
    } else {
      let e = i ? Number(i.dataset.ring) : view.pickRing(a, c);
      if (e >= 0) {
        let { model: t, radius: n } = view.rings[e],
          r = view.project(t.position.x, t.position.y, t.position.z),
          i = view.local(a, c);
        settling.delete(e);
        born = performance.now() - 200;
        fruit.mesh.scale.setScalar(1);
        drag = {
          id: d,
          kind: `ring`,
          index: e,
          offsetX: r.x - i.x,
          offsetY: r.y - i.y,
          position: view.ringPickupAt(r.x, r.y, n),
          grabbed: t.position.clone(),
          pose: t.quaternion.clone(),
          began: performance.now(),
          moved: !1,
          pointerX: i.x,
          pointerY: i.y,
          gripAimReady: !1,
          lastContact: -Infinity,
          measurement: measureMesh(fruit.mesh.geometry, fruit.mesh.quaternion),
        };
        sound.effect("ring");
        stage.dataset.gesture = `measure`;
        view.updateRingLabel(e, !0);
        hint.textContent = `左右から横へ通す • 離した場所に置く`;
        hint.hidden = !1;
      } else {
        if (view.targetBox(a, c) >= 0) return;
        drag = { id: d, kind: `rotate`, lastX: a, lastY: c };
        stage.dataset.gesture = `rotate`;
      }
    }
    t.preventDefault();
    stage.setPointerCapture(d);
  });
  document.addEventListener(`pointermove`, (t) => {
    if (
      drag?.id !== t.pointerId ||
      phase !== `play` ||
      performance.now() >= deadline
    )
      return;
    let { clientX: r, clientY: i } = t;
    switch (drag.kind) {
      case `ring`: {
        let e = view.local(r, i);
        drag.pointerX = e.x;
        drag.pointerY = e.y;
        drag.moved = !0;
        placeRing(drag, performance.now());
        break;
      }
      case `fruit`:
        placeFruit(drag, r, i);
        break;
      case `rotate`:
        (fruit.mesh.rotateOnWorldAxis(worldY, (r - drag.lastX) * 0.014),
          fruit.mesh.rotateOnWorldAxis(worldX, (i - drag.lastY) * 0.014),
          (drag.lastX = r),
          (drag.lastY = i));
    }
  });
  document.addEventListener(`pointerup`, (e) => release(e, !1));
  document.addEventListener(`pointercancel`, (e) => release(e, !0));
  document.addEventListener(`lostpointercapture`, (e) => {
    e.buttons === 0 && release(e, !0);
  });
  spawn(performance.now());
  showTitle();
  requestAnimationFrame(frame);
}
