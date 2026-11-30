// A practical awk subset: arrays, loops, if, functions, printf, and the usual field variables.

export function runAwk(script, input, options = {}) {
  let parsed;
  try { parsed = parseProgram(script); }
  catch (e) { return { error: e.message }; }
  const rt = {
    FS: options.FS == null ? ' ' : String(options.FS),
    OFS: ' ',
    ORS: '\n',
    vars: Object.assign({ FS: options.FS == null ? ' ' : String(options.FS), OFS: ' ' }, options.vars || {}),
    funcs: parsed.funcs,
    out: [],
    steps: 0,
  };
  const beginRec = blankRec();
  for (const block of parsed.begin) execBlock(block, rt, beginRec);
  const lines = splitLines(String(input || ''));
  for (let n = 0; n < lines.length; n++) {
    const rec = makeRec(lines[n], rt.FS, n + 1);
    rt.vars.NR = n + 1;
    rt.vars.NF = rec.nf;
    rt.vars.FS = rt.FS;
    for (const rule of parsed.rules) {
      if (evalExpr(rule.pattern, rt, rec)) execBlock(rule.body, rt, rec);
    }
  }
  rt.vars.NR = lines.length;
  for (const block of parsed.end) execBlock(block, rt, blankRec());
  const text = rt.out.join('');
  return { text };
}

function splitLines(text) {
  if (text === '') return [];
  const lines = text.split('\n');
  if (text.endsWith('\n')) lines.pop();
  return lines;
}

function blankRec() {
  return { line: '', fields: [], nf: 0, nr: 0 };
}

function makeRec(line, FS, nr) {
  const fields = FS === ' ' ? (line.trim() ? line.trim().split(/\s+/) : []) : line.split(FS);
  return { line, fields, nf: fields.length, nr };
}

function tokenize(src) {
  const t = [];
  let i = 0;
  const s = String(src);
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '#') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '\n') { t.push({ k: 'nl', v: '\n' }); i++; continue; }
    if (c === '"') {
      let v = '';
      i++;
      while (i < s.length && s[i] !== '"') {
        if (s[i] === '\\' && i + 1 < s.length) {
          const n = s[i + 1];
          v += n === 'n' ? '\n' : n === 't' ? '\t' : n;
          i += 2;
          continue;
        }
        v += s[i++];
      }
      i++;
      t.push({ k: 'str', v });
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      let v = '';
      while (i < s.length && /[0-9.]/.test(s[i])) v += s[i++];
      t.push({ k: 'num', v: Number(v) });
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let v = '';
      while (i < s.length && /[A-Za-z0-9_]/.test(s[i])) v += s[i++];
      t.push({ k: 'id', v });
      continue;
    }
    const two = s.slice(i, i + 2);
    if (['++', '--', '+=', '-=', '*=', '/=', '==', '!=', '<=', '>=', '&&', '||', '!~'].includes(two)) {
      t.push({ k: 'op', v: two });
      i += 2;
      continue;
    }
    if (c === '/' && regexOk(t)) {
      let v = '';
      i++;
      while (i < s.length && s[i] !== '/') {
        if (s[i] === '\\' && i + 1 < s.length) { v += s[i + 1]; i += 2; continue; }
        v += s[i++];
      }
      i++;
      t.push({ k: 're', v });
      continue;
    }
    t.push({ k: 'op', v: c });
    i++;
  }
  return t;
}

function regexOk(t) {
  const p = [...t].reverse().find((x) => x.k !== 'nl');
  if (!p) return true;
  if (p.k === 'num' || p.k === 'str' || p.k === 're') return false;
  if (p.k === 'id') return false;
  if (p.v === ')' || p.v === ']') return false;
  return true;
}

function parseProgram(script) {
  const p = new Parser(tokenize(script));
  const funcs = {};
  const begin = [];
  const end = [];
  const rules = [];
  while (!p.done()) {
    p.skipNl();
    if (p.done()) break;
    if (p.isId('function')) {
      p.pop();
      const name = p.pop().v;
      p.expect('(');
      const args = [];
      if (!p.eat(')')) {
        do { args.push(p.pop().v); } while (p.eat(','));
        p.expect(')');
      }
      funcs[name] = { args, body: p.block() };
      continue;
    }
    if (p.isId('BEGIN') || p.isId('END')) {
      const which = p.pop().v;
      const body = p.block();
      (which === 'BEGIN' ? begin : end).push(body);
      continue;
    }
    if (p.peekv() === '{') {
      rules.push({ pattern: { type: 'bool', v: true }, body: p.block() });
      continue;
    }
    const pattern = p.expr();
    p.skipNl();
    const body = p.peekv() === '{' ? p.block() : [{ type: 'print', args: [{ type: 'field', index: { type: 'num', v: 0 } }], comma: false }];
    rules.push({ pattern, body });
  }
  return { funcs, begin, end, rules };
}

class Parser {
  constructor(tokens) { this.t = tokens; this.i = 0; }
  done() { return this.i >= this.t.length; }
  peek() { return this.t[this.i]; }
  peekv() { return this.peek() && this.peek().v; }
  pop() { return this.t[this.i++]; }
  eat(v) { if (this.peekv() === v) { this.i++; return true; } return false; }
  expect(v) { if (!this.eat(v)) throw new Error('awk: expected ' + v); }
  isId(v) { return this.peek() && this.peek().k === 'id' && this.peek().v === v; }
  skipNl() { while (this.peek() && this.peek().k === 'nl') this.i++; }
  block() {
    this.skipNl();
    this.expect('{');
    const stmts = [];
    while (!this.done() && this.peekv() !== '}') {
      this.skipNl();
      if (this.peekv() === '}') break;
      stmts.push(this.stmt());
      this.eat(';');
      this.skipNl();
    }
    this.expect('}');
    return stmts;
  }
  stmt() {
    this.skipNl();
    if (this.isId('if')) {
      this.pop();
      this.expect('(');
      const cond = this.expr();
      this.expect(')');
      const then = this.stmt();
      let alt = null;
      this.skipNl();
      if (this.isId('else')) { this.pop(); alt = this.stmt(); }
      return { type: 'if', cond, then, alt };
    }
    if (this.isId('while')) {
      this.pop();
      this.expect('(');
      const cond = this.expr();
      this.expect(')');
      return { type: 'while', cond, body: this.stmt() };
    }
    if (this.isId('for')) {
      this.pop();
      this.expect('(');
      if (this.peek() && this.peek().k === 'id' && this.t[this.i + 1] && this.t[this.i + 1].v === 'in') {
        const name = this.pop().v;
        this.expect('in');
        const array = this.pop().v;
        this.expect(')');
        return { type: 'forin', name, array, body: this.stmt() };
      }
      const init = this.peekv() === ';' ? null : this.expr();
      this.expect(';');
      const cond = this.peekv() === ';' ? { type: 'bool', v: true } : this.expr();
      this.expect(';');
      const step = this.peekv() === ')' ? null : this.expr();
      this.expect(')');
      return { type: 'for', init, cond, step, body: this.stmt() };
    }
    if (this.isId('print') || this.isId('printf')) {
      const kind = this.pop().v;
      const args = [];
      if (this.peek() && this.peek().k !== 'nl' && this.peekv() !== ';' && this.peekv() !== '}') {
        args.push(this.expr());
        while (this.eat(',')) args.push(this.expr());
      }
      return { type: kind, args };
    }
    if (this.isId('return')) {
      this.pop();
      const value = this.peek() && this.peek().k !== 'nl' && this.peekv() !== ';' && this.peekv() !== '}' ? this.expr() : { type: 'num', v: 0 };
      return { type: 'return', value };
    }
    if (this.peekv() === '{') return { type: 'block', body: this.block() };
    return { type: 'expr', expr: this.expr() };
  }
  expr() { return this.assignment(); }
  assignment() {
    const left = this.or();
    if (['=', '+=', '-=', '*=', '/='].includes(this.peekv())) {
      const op = this.pop().v;
      return { type: 'assign', op, left, right: this.assignment() };
    }
    return left;
  }
  or() { let l = this.and(); while (this.eat('||')) l = { type: 'bin', op: '||', l, r: this.and() }; return l; }
  and() { let l = this.match(); while (this.eat('&&')) l = { type: 'bin', op: '&&', l, r: this.match() }; return l; }
  match() {
    let l = this.cmp();
    while (this.peekv() === '~' || this.peekv() === '!~') {
      const op = this.pop().v;
      l = { type: 'bin', op, l, r: this.cmp() };
    }
    return l;
  }
  cmp() {
    let l = this.concat();
    while (['==', '!=', '<', '>', '<=', '>='].includes(this.peekv())) {
      const op = this.pop().v;
      l = { type: 'bin', op, l, r: this.concat() };
    }
    return l;
  }
  concat() {
    let l = this.add();
    while (this.primaryStart()) l = { type: 'cat', l, r: this.add() };
    return l;
  }
  primaryStart() {
    const p = this.peek();
    if (!p || p.k === 'nl') return false;
    return p.k === 'id' || p.k === 'num' || p.k === 'str' || p.k === 're' || p.v === '(' || p.v === '$';
  }
  add() {
    let l = this.mul();
    while (this.peekv() === '+' || this.peekv() === '-') {
      const op = this.pop().v;
      l = { type: 'bin', op, l, r: this.mul() };
    }
    return l;
  }
  mul() {
    let l = this.unary();
    while (['*', '/', '%'].includes(this.peekv())) {
      const op = this.pop().v;
      l = { type: 'bin', op, l, r: this.unary() };
    }
    return l;
  }
  unary() {
    if (this.peekv() === '!' || this.peekv() === '-' || this.peekv() === '+') {
      const op = this.pop().v;
      return { type: 'unary', op, x: this.unary() };
    }
    if (this.peekv() === '++' || this.peekv() === '--') {
      const op = this.pop().v;
      return { type: 'pre', op, x: this.unary() };
    }
    return this.postfix();
  }
  postfix() {
    let l = this.primary();
    if (this.peekv() === '++' || this.peekv() === '--') l = { type: 'post', op: this.pop().v, x: l };
    return l;
  }
  primary() {
    if (this.eat('$')) return { type: 'field', index: this.unary() };
    if (this.eat('(')) { const e = this.expr(); this.expect(')'); return e; }
    const tok = this.pop();
    if (!tok) throw new Error('awk: unexpected end');
    if (tok.k === 'num') return { type: 'num', v: tok.v };
    if (tok.k === 'str') return { type: 'str', v: tok.v };
    if (tok.k === 're') return { type: 're', v: tok.v };
    if (tok.k === 'id') {
      if (this.eat('(')) {
        const args = [];
        if (!this.eat(')')) {
          do { args.push(this.expr()); } while (this.eat(','));
          this.expect(')');
        }
        return { type: 'call', name: tok.v, args };
      }
      if (this.eat('[')) {
        const index = this.expr();
        this.expect(']');
        return { type: 'index', name: tok.v, index };
      }
      return { type: 'var', name: tok.v };
    }
    throw new Error('awk: unexpected ' + tok.v);
  }
}

function execBlock(stmts, rt, rec) {
  for (const stmt of stmts || []) {
    const flag = execStmt(stmt, rt, rec);
    if (flag) return flag;
    if (rt.steps++ > 100000) throw new Error('awk: loop limit');
  }
  return null;
}

function execStmt(stmt, rt, rec) {
  if (!stmt) return null;
  if (stmt.type === 'block') return execBlock(stmt.body, rt, rec);
  if (stmt.type === 'if') {
    if (truthy(evalExpr(stmt.cond, rt, rec))) return execStmt(stmt.then, rt, rec);
    if (stmt.alt) return execStmt(stmt.alt, rt, rec);
    return null;
  }
  if (stmt.type === 'while') {
    let guard = 0;
    while (truthy(evalExpr(stmt.cond, rt, rec))) {
      const flag = execStmt(stmt.body, rt, rec);
      if (flag && flag.type === 'break') break;
      if (flag && flag.type === 'return') return flag;
      if (++guard > 100000) break;
    }
    return null;
  }
  if (stmt.type === 'for') {
    if (stmt.init) evalExpr(stmt.init, rt, rec);
    let guard = 0;
    while (truthy(evalExpr(stmt.cond, rt, rec))) {
      const flag = execStmt(stmt.body, rt, rec);
      if (flag && flag.type === 'break') break;
      if (flag && flag.type === 'return') return flag;
      if (stmt.step) evalExpr(stmt.step, rt, rec);
      if (++guard > 100000) break;
    }
    return null;
  }
  if (stmt.type === 'forin') {
    const arr = asArray(ensure(rt, stmt.array));
    for (const key of Object.keys(arr.data)) {
      setScalar(rt, stmt.name, key);
      const flag = execStmt(stmt.body, rt, rec);
      if (flag && flag.type === 'break') break;
      if (flag && flag.type === 'return') return flag;
    }
    return null;
  }
  if (stmt.type === 'print') {
    const vals = stmt.args.length ? stmt.args.map((a) => evalExpr(a, rt, rec)) : [rec.line];
    rt.out.push(vals.map(show).join(rt.OFS) + rt.ORS);
    return null;
  }
  if (stmt.type === 'printf') {
    const vals = stmt.args.map((a) => evalExpr(a, rt, rec));
    rt.out.push(awkPrintf(String(vals[0] ?? ''), vals.slice(1)));
    return null;
  }
  if (stmt.type === 'return') return { type: 'return', value: evalExpr(stmt.value, rt, rec) };
  if (stmt.type === 'expr') evalExpr(stmt.expr, rt, rec);
  return null;
}

function evalExpr(node, rt, rec) {
  if (!node) return '';
  if (node.type === 'num' || node.type === 'str' || node.type === 'bool') return node.v;
  if (node.type === 're') return node.v;
  if (node.type === 'var') return readScalar(rt, node.name, rec);
  if (node.type === 'field') {
    const n = num(evalExpr(node.index, rt, rec));
    if (n === 0) return rec.line;
    return rec.fields[n - 1] ?? '';
  }
  if (node.type === 'index') return readIndex(rt, node.name, show(evalExpr(node.index, rt, rec)));
  if (node.type === 'cat') return show(evalExpr(node.l, rt, rec)) + show(evalExpr(node.r, rt, rec));
  if (node.type === 'unary') {
    const v = num(evalExpr(node.x, rt, rec));
    if (node.op === '!') return truthy(evalExpr(node.x, rt, rec)) ? 0 : 1;
    if (node.op === '-') return -v;
    return v;
  }
  if (node.type === 'pre' || node.type === 'post') {
    const cur = num(readLvalue(node.x, rt, rec));
    const next = node.op === '++' ? cur + 1 : cur - 1;
    writeLvalue(node.x, rt, rec, next);
    return node.type === 'pre' ? next : cur;
  }
  if (node.type === 'assign') {
    const right = evalExpr(node.right, rt, rec);
    const cur = node.op === '=' ? 0 : num(readLvalue(node.left, rt, rec));
    let value = right;
    if (node.op === '+=') value = cur + num(right);
    if (node.op === '-=') value = cur - num(right);
    if (node.op === '*=') value = cur * num(right);
    if (node.op === '/=') value = cur / (num(right) || 1);
    writeLvalue(node.left, rt, rec, value);
    return value;
  }
  if (node.type === 'call') {
    if (node.name === 'split' && node.args[1] && node.args[1].type === 'var') {
      const parts = [evalExpr(node.args[0], rt, rec), node.args[1].name];
      if (node.args[2]) parts.push(evalExpr(node.args[2], rt, rec));
      return callFn('split', parts, rt, rec);
    }
    return callFn(node.name, node.args.map((a) => evalExpr(a, rt, rec)), rt, rec);
  }
  if (node.type === 'bin') {
    const l = evalExpr(node.l, rt, rec);
    const r = evalExpr(node.r, rt, rec);
    if (node.op === '||') return truthy(l) ? l : r;
    if (node.op === '&&') return truthy(l) ? r : l;
    if (node.op === '~') return new RegExp(String(r)).test(show(l)) ? 1 : 0;
    if (node.op === '!~') return new RegExp(String(r)).test(show(l)) ? 0 : 1;
    if (numericOp(node.op, l, r)) {
      const ln = num(l); const rn = num(r);
      if (node.op === '==') return ln === rn ? 1 : 0;
      if (node.op === '!=') return ln !== rn ? 1 : 0;
      if (node.op === '<') return ln < rn ? 1 : 0;
      if (node.op === '>') return ln > rn ? 1 : 0;
      if (node.op === '<=') return ln <= rn ? 1 : 0;
      if (node.op === '>=') return ln >= rn ? 1 : 0;
      if (node.op === '+') return ln + rn;
      if (node.op === '-') return ln - rn;
      if (node.op === '*') return ln * rn;
      if (node.op === '/') return rn === 0 ? 0 : ln / rn;
      if (node.op === '%') return rn === 0 ? 0 : ln % rn;
    }
    if (node.op === '+') return show(l) + show(r);
    if (node.op === '==') return show(l) === show(r) ? 1 : 0;
    if (node.op === '!=') return show(l) !== show(r) ? 1 : 0;
    if (node.op === '<') return show(l) < show(r) ? 1 : 0;
    if (node.op === '>') return show(l) > show(r) ? 1 : 0;
    return 0;
  }
  return '';
}

function numericOp(op, l, r) {
  if ('+-*/%'.includes(op[0] || op)) return typeof l === 'number' || typeof r === 'number' || /^-?\d+(\.\d+)?$/.test(String(l)) || /^-?\d+(\.\d+)?$/.test(String(r));
  return typeof l === 'number' || typeof r === 'number' || (/^-?\d+(\.\d+)?$/.test(String(l)) && /^-?\d+(\.\d+)?$/.test(String(r)));
}

function truthy(v) {
  if (v == null || v === '' || v === 0 || v === '0') return false;
  return true;
}
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function show(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  if (typeof v === 'object' && v.arr) return '';
  return String(v);
}

function ensure(rt, name) {
  if (!Object.prototype.hasOwnProperty.call(rt.vars, name) || !rt.vars[name] || !rt.vars[name].arr) rt.vars[name] = { arr: true, data: {} };
  return rt.vars[name];
}
function asArray(v) { return v && v.arr ? v : { arr: true, data: {} }; }
function setScalar(rt, name, value) { rt.vars[name] = value; }
function readScalar(rt, name, rec) {
  if (name === 'NR') return rec.nr || rt.vars.NR || 0;
  if (name === 'NF') return rec.nf || 0;
  if (name === 'FS') return rt.FS;
  if (name === 'OFS') return rt.OFS;
  if (!Object.prototype.hasOwnProperty.call(rt.vars, name)) return '';
  return rt.vars[name];
}
function readIndex(rt, name, index) {
  const arr = ensure(rt, name);
  return Object.prototype.hasOwnProperty.call(arr.data, index) ? arr.data[index] : '';
}
function readLvalue(node, rt, rec) {
  if (node.type === 'var') return readScalar(rt, node.name, rec);
  if (node.type === 'index') return readIndex(rt, node.name, show(evalExpr(node.index, rt, rec)));
  if (node.type === 'field') return evalExpr(node, rt, rec);
  return 0;
}
function writeLvalue(node, rt, rec, value) {
  if (node.type === 'var') { rt.vars[node.name] = value; return; }
  if (node.type === 'index') {
    const arr = ensure(rt, node.name);
    arr.data[show(evalExpr(node.index, rt, rec))] = value;
    return;
  }
  if (node.type === 'field') {
    const n = num(evalExpr(node.index, rt, rec));
    if (n === 0) rec.line = show(value);
    else {
      while (rec.fields.length < n) rec.fields.push('');
      rec.fields[n - 1] = show(value);
      rec.nf = rec.fields.length;
    }
  }
}
function callFn(name, args, rt, rec) {
  if (name === 'length') return show(args[0] ?? rec.line).length;
  if (name === 'substr') return show(args[0] ?? '').slice(Math.max(0, num(args[1]) - 1), args[2] == null ? undefined : Math.max(0, num(args[1]) - 1) + num(args[2]));
  if (name === 'tolower') return show(args[0] ?? '').toLowerCase();
  if (name === 'toupper') return show(args[0] ?? '').toUpperCase();
  if (name === 'split') {
    const parts = show(args[0] ?? '').split(args[2] == null || args[2] === '' ? rt.FS === ' ' ? /\s+/ : rt.FS : String(args[2]));
    const arr = { arr: true, data: {} };
    parts.forEach((part, i) => { arr.data[String(i + 1)] = part; });
    if (typeof args[1] === 'string') rt.vars[args[1]] = arr;
    return parts.length;
  }
  const fn = rt.funcs[name];
  if (!fn) return '';
  const saved = {};
  fn.args.forEach((arg, i) => {
    saved[arg] = rt.vars[arg];
    rt.vars[arg] = args[i];
  });
  const flag = execBlock(fn.body, rt, rec);
  fn.args.forEach((arg) => { rt.vars[arg] = saved[arg]; });
  return flag && flag.type === 'return' ? flag.value : '';
}

function awkPrintf(fmt, args) {
  let n = 0;
  return fmt.replace(/%[-+ #0]*\d*(?:\.\d+)?[sdif%]/g, (spec) => {
    if (spec === '%%') return '%';
    const v = args[n++];
    if (/[di]$/.test(spec)) return String(Math.trunc(num(v)));
    if (/f$/.test(spec)) {
      const m = spec.match(/\.(\d+)f$/);
      return num(v).toFixed(m ? Number(m[1]) : 6);
    }
    return show(v);
  });
}
