/** Front-end gate: answer the complex-declaration quiz to unlock browsing. */

const STORAGE_KEY = 'anonymous-fys-gate-unlocked';
const GATE_MODE_CLASS = 'is-gate';

export function isUnlocked() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlock() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // sessionStorage may be unavailable; unlock lasts for this page load only.
  }
}

function enterGateMode() {
  document.documentElement.classList.add(GATE_MODE_CLASS);
}

function leaveGateMode() {
  document.documentElement.classList.remove(GATE_MODE_CLASS);
}

/**
 * Render a single complex-declaration quiz into `root`.
 * Calls `onSuccess` after the correct option (and after unlocking storage).
 */
export function renderGate(root, { onSuccess }) {
  enterGateMode();

  root.innerHTML = `
    <div class="gate" role="dialog" aria-labelledby="gate-quiz-title" aria-modal="true">
      <div class="gate-panel">
        <section class="gate-quiz" aria-labelledby="gate-quiz-title">
          <p class="gate-kicker">准入测试 · 复杂声明</p>
          <h2 id="gate-quiz-title" class="gate-quiz-title">
            下面这个声明里，<code>f</code> 是什么？
          </h2>
          <pre class="gate-code"><code>int (*(*f)(int))[10];</code></pre>
          <div class="gate-options" role="group" aria-label="选择 f 的类型">
            <button type="button" class="gate-option" data-gate-option="a">
              <span class="gate-option-key">A</span>
              <span>一个函数：接受 <code>int</code>，返回「10 个 int 的数组」</span>
            </button>
            <button type="button" class="gate-option" data-gate-option="b">
              <span class="gate-option-key">B</span>
              <span>一个指向函数的指针：函数接受 <code>int</code>，返回「指向 10 个 int 数组的指针」</span>
            </button>
            <button type="button" class="gate-option" data-gate-option="c">
              <span class="gate-option-key">C</span>
              <span>一个指向数组的指针：数组的 10 个元素都是「接受 int 的函数指针」</span>
            </button>
            <button type="button" class="gate-option" data-gate-option="d">
              <span class="gate-option-key">D</span>
              <span>一个数组：10 个元素都是「指向函数的指针」，函数接受 int 返回 int</span>
            </button>
          </div>
          <p class="gate-explain" id="gate-explain" role="status" hidden></p>
          <p class="gate-quiz-hint">提示：先找标识符，再按「右看、左看」由内向外读，括号会改变结合顺序。</p>
        </section>
      </div>
    </div>
  `;

  const options = [...root.querySelectorAll('[data-gate-option]')];
  const explain = root.querySelector('#gate-explain');

  const CORRECT_OPTION = 'b';
  const EXPLAIN_OK =
    '正确。读法：f → *f 是指针 → (*f)(int) 说明它指向函数 → 该函数返回 (*)[10]，也就是指向 int[10] 的指针。对照：int (*g[10])(int) 才是「10 个函数指针的数组」。';
  const EXPLAIN_HINT =
    '不对。注意 (*f)(int) 这对括号：被括起来的是 *f，所以 f 首先是指针而不是函数；再看最外层的 [10] 挂在函数返回值上。';
  let solved = false;

  root.querySelector('.gate-quiz')?.addEventListener('click', (event) => {
    if (solved) return;
    const btn = event.target instanceof Element ? event.target.closest('[data-gate-option]') : null;
    if (!btn) return;
    const pick = btn.getAttribute('data-gate-option');

    if (pick !== CORRECT_OPTION) {
      btn.classList.add('is-wrong');
      explain.hidden = false;
      explain.className = 'gate-explain is-bad';
      explain.textContent = EXPLAIN_HINT;
      return;
    }

    solved = true;
    btn.classList.remove('is-wrong');
    btn.classList.add('is-correct');
    options.forEach((option) => {
      option.disabled = true;
    });
    explain.hidden = false;
    explain.className = 'gate-explain is-ok';
    explain.textContent = EXPLAIN_OK;
    unlock();
    window.setTimeout(() => {
      leaveGateMode();
      onSuccess();
    }, 900);
  });
}
