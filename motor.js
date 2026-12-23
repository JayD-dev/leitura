/* Motor de EPUB: foliate-js, de John Factotum, licença MIT. https://github.com/johnfactotum/foliate-js
   Inclui zip.js, de Gildas Lormeau, licença BSD-3-Clause. */
var Motor = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e2) {
      throw err = [e2], e2;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../fol/epubcfi.js
  var findIndices, splitAt, concatArrays, isNumber, isCFI, escapeCFI, wrap, unwrap, lift, joinIndir, tokenizer, findTokens, parser, parserIndir, parse, partToString, toInnerString, toString, collapse, buildRange, isTextNode, isElementNode, getChildNodes, indexChildNodes, partsToNode, nodeToParts, fromRange, toRange, fromElements, toElement, fake;
  var init_epubcfi = __esm({
    "../fol/epubcfi.js"() {
      findIndices = (arr, f2) => arr.map((x2, i2, a2) => f2(x2, i2, a2) ? i2 : null).filter((x2) => x2 != null);
      splitAt = (arr, is) => [-1, ...is, arr.length].reduce(({ xs, a: a2 }, b2) => ({ xs: xs?.concat([arr.slice(a2 + 1, b2)]) ?? [], a: b2 }), {}).xs;
      concatArrays = (a2, b2) => a2.slice(0, -1).concat([a2[a2.length - 1].concat(b2[0])]).concat(b2.slice(1));
      isNumber = /\d/;
      isCFI = /^epubcfi\((.*)\)$/;
      escapeCFI = (str) => str.replace(/[\^[\](),;=]/g, "^$&");
      wrap = (x2) => isCFI.test(x2) ? x2 : `epubcfi(${x2})`;
      unwrap = (x2) => x2.match(isCFI)?.[1] ?? x2;
      lift = (f2) => (...xs) => `epubcfi(${f2(...xs.map((x2) => x2.match(isCFI)?.[1] ?? x2))})`;
      joinIndir = lift((...xs) => xs.join("!"));
      tokenizer = (str) => {
        const tokens = [];
        let state, escape, value = "";
        const push = (x2) => (tokens.push(x2), state = null, value = "");
        const cat = (x2) => (value += x2, escape = false);
        for (const char of Array.from(str.trim()).concat("")) {
          if (char === "^" && !escape) {
            escape = true;
            continue;
          }
          if (state === "!") push(["!"]);
          else if (state === ",") push([","]);
          else if (state === "/" || state === ":") {
            if (isNumber.test(char)) {
              cat(char);
              continue;
            } else push([state, parseInt(value)]);
          } else if (state === "~") {
            if (isNumber.test(char) || char === ".") {
              cat(char);
              continue;
            } else push(["~", parseFloat(value)]);
          } else if (state === "@") {
            if (char === ":") {
              push(["@", parseFloat(value)]);
              state = "@";
              continue;
            }
            if (isNumber.test(char) || char === ".") {
              cat(char);
              continue;
            } else push(["@", parseFloat(value)]);
          } else if (state === "[") {
            if (char === ";" && !escape) {
              push(["[", value]);
              state = ";";
            } else if (char === "," && !escape) {
              push(["[", value]);
              state = "[";
            } else if (char === "]" && !escape) push(["[", value]);
            else cat(char);
            continue;
          } else if (state?.startsWith(";")) {
            if (char === "=" && !escape) {
              state = `;${value}`;
              value = "";
            } else if (char === ";" && !escape) {
              push([state, value]);
              state = ";";
            } else if (char === "]" && !escape) push([state, value]);
            else cat(char);
            continue;
          }
          if (char === "/" || char === ":" || char === "~" || char === "@" || char === "[" || char === "!" || char === ",") state = char;
        }
        return tokens;
      };
      findTokens = (tokens, x2) => findIndices(tokens, ([t2]) => t2 === x2);
      parser = (tokens) => {
        const parts = [];
        let state;
        for (const [type, val] of tokens) {
          if (type === "/") parts.push({ index: val });
          else {
            const last = parts[parts.length - 1];
            if (type === ":") last.offset = val;
            else if (type === "~") last.temporal = val;
            else if (type === "@") last.spatial = (last.spatial ?? []).concat(val);
            else if (type === ";s") last.side = val;
            else if (type === "[") {
              if (state === "/" && val) last.id = val;
              else {
                last.text = (last.text ?? []).concat(val);
                continue;
              }
            }
          }
          state = type;
        }
        return parts;
      };
      parserIndir = (tokens) => splitAt(tokens, findTokens(tokens, "!")).map(parser);
      parse = (cfi) => {
        const tokens = tokenizer(unwrap(cfi));
        const commas = findTokens(tokens, ",");
        if (!commas.length) return parserIndir(tokens);
        const [parent, start, end] = splitAt(tokens, commas).map(parserIndir);
        return { parent, start, end };
      };
      partToString = ({ index, id, offset, temporal, spatial, text, side }) => {
        const param = side ? `;s=${side}` : "";
        return `/${index}` + (id ? `[${escapeCFI(id)}${param}]` : "") + (offset != null && index % 2 ? `:${offset}` : "") + (temporal ? `~${temporal}` : "") + (spatial ? `@${spatial.join(":")}` : "") + (text || !id && side ? "[" + (text?.map(escapeCFI)?.join(",") ?? "") + param + "]" : "");
      };
      toInnerString = (parsed) => parsed.parent ? [parsed.parent, parsed.start, parsed.end].map(toInnerString).join(",") : parsed.map((parts) => parts.map(partToString).join("")).join("!");
      toString = (parsed) => wrap(toInnerString(parsed));
      collapse = (x2, toEnd) => typeof x2 === "string" ? toString(collapse(parse(x2), toEnd)) : x2.parent ? concatArrays(x2.parent, x2[toEnd ? "end" : "start"]) : x2;
      buildRange = (from, to) => {
        if (typeof from === "string") from = parse(from);
        if (typeof to === "string") to = parse(to);
        from = collapse(from);
        to = collapse(to, true);
        const localFrom = from[from.length - 1], localTo = to[to.length - 1];
        const localParent = [], localStart = [], localEnd = [];
        let pushToParent = true;
        const len = Math.max(localFrom.length, localTo.length);
        for (let i2 = 0; i2 < len; i2++) {
          const a2 = localFrom[i2], b2 = localTo[i2];
          pushToParent &&= a2?.index === b2?.index && !a2?.offset && !b2?.offset;
          if (pushToParent) localParent.push(a2);
          else {
            if (a2) localStart.push(a2);
            if (b2) localEnd.push(b2);
          }
        }
        const parent = from.slice(0, -1).concat([localParent]);
        return toString({ parent, start: [localStart], end: [localEnd] });
      };
      isTextNode = ({ nodeType }) => nodeType === 3 || nodeType === 4;
      isElementNode = ({ nodeType }) => nodeType === 1;
      getChildNodes = (node, filter3) => {
        const nodes = Array.from(node.childNodes).filter((node2) => isTextNode(node2) || isElementNode(node2));
        return filter3 ? nodes.map((node2) => {
          const accept = filter3(node2);
          if (accept === NodeFilter.FILTER_REJECT) return null;
          else if (accept === NodeFilter.FILTER_SKIP) return getChildNodes(node2, filter3);
          else return node2;
        }).flat().filter((x2) => x2) : nodes;
      };
      indexChildNodes = (node, filter3) => {
        const nodes = getChildNodes(node, filter3).reduce((arr, node2) => {
          let last = arr[arr.length - 1];
          if (!last) arr.push(node2);
          else if (isTextNode(node2)) {
            if (Array.isArray(last)) last.push(node2);
            else if (isTextNode(last)) arr[arr.length - 1] = [last, node2];
            else arr.push(node2);
          } else {
            if (isElementNode(last)) arr.push(null, node2);
            else arr.push(node2);
          }
          return arr;
        }, []);
        if (isElementNode(nodes[0])) nodes.unshift("first");
        if (isElementNode(nodes[nodes.length - 1])) nodes.push("last");
        nodes.unshift("before");
        nodes.push("after");
        return nodes;
      };
      partsToNode = (node, parts, filter3) => {
        const { id } = parts[parts.length - 1];
        if (id) {
          const el = node.ownerDocument.getElementById(id);
          if (el) return { node: el, offset: 0 };
        }
        for (const { index } of parts) {
          const newNode = node ? indexChildNodes(node, filter3)[index] : null;
          if (newNode === "first") return { node: node.firstChild ?? node };
          if (newNode === "last") return { node: node.lastChild ?? node };
          if (newNode === "before") return { node, before: true };
          if (newNode === "after") return { node, after: true };
          node = newNode;
        }
        const { offset } = parts[parts.length - 1];
        if (!Array.isArray(node)) return { node, offset };
        let sum = 0;
        for (const n2 of node) {
          const { length } = n2.nodeValue;
          if (sum + length >= offset) return { node: n2, offset: offset - sum };
          sum += length;
        }
      };
      nodeToParts = (node, offset, filter3) => {
        let { id, parentNode } = node;
        while (filter3 && parentNode && parentNode !== node.ownerDocument.documentElement && filter3(parentNode) === NodeFilter.FILTER_SKIP)
          parentNode = parentNode.parentNode;
        const indexed = indexChildNodes(parentNode, filter3);
        const index = indexed.findIndex((x2) => Array.isArray(x2) ? x2.some((x3) => x3 === node) : x2 === node);
        const chunk = indexed[index];
        if (Array.isArray(chunk)) {
          let sum = 0;
          for (const x2 of chunk) {
            if (x2 === node) {
              sum += offset;
              break;
            } else sum += x2.nodeValue.length;
          }
          offset = sum;
        }
        const part = { id, index, offset };
        return (parentNode !== node.ownerDocument.documentElement ? nodeToParts(parentNode, null, filter3).concat(part) : [part]).filter((x2) => x2.index !== -1);
      };
      fromRange = (range, filter3) => {
        const { startContainer, startOffset, endContainer, endOffset } = range;
        const start = nodeToParts(startContainer, startOffset, filter3);
        if (range.collapsed) return toString([start]);
        const end = nodeToParts(endContainer, endOffset, filter3);
        return buildRange([start], [end]);
      };
      toRange = (doc, parts, filter3) => {
        const startParts = collapse(parts);
        const endParts = collapse(parts, true);
        const root = doc.documentElement;
        const start = partsToNode(root, startParts[0], filter3);
        const end = partsToNode(root, endParts[0], filter3);
        const range = doc.createRange();
        if (start.before) range.setStartBefore(start.node);
        else if (start.after) range.setStartAfter(start.node);
        else range.setStart(start.node, start.offset);
        if (end.before) range.setEndBefore(end.node);
        else if (end.after) range.setEndAfter(end.node);
        else range.setEnd(end.node, end.offset);
        return range;
      };
      fromElements = (elements) => {
        const results = [];
        const { parentNode } = elements[0];
        const parts = nodeToParts(parentNode);
        for (const [index, node] of indexChildNodes(parentNode).entries()) {
          const el = elements[results.length];
          if (node === el)
            results.push(toString([parts.concat({ id: el.id, index })]));
        }
        return results;
      };
      toElement = (doc, parts) => partsToNode(doc.documentElement, collapse(parts)).node;
      fake = {
        fromIndex: (index) => wrap(`/6/${(index + 1) * 2}`),
        toIndex: (parts) => parts?.at(-1).index / 2 - 1
      };
    }
  });

  // ../fol/vendor/zip.js
  var zip_exports = {};
  __export(zip_exports, {
    BlobReader: () => Ge,
    BlobWriter: () => Je,
    TextWriter: () => Qe,
    ZipReader: () => Et,
    configure: () => w
  });
  function w(e2) {
    const { baseURI: t2, chunkSize: r2, maxWorkers: n2, terminateWorkerTimeout: s2, useCompressionStream: a2, useWebWorkers: i2, CompressionStream: o2, DecompressionStream: c2, CompressionStreamZlib: l2, DecompressionStreamZlib: u2, workerURI: d2, wasmURI: f2 } = e2;
    g("baseURI", t2), g("wasmURI", f2), g("workerURI", d2), g("chunkSize", r2), g("maxWorkers", n2), g("terminateWorkerTimeout", s2), g("useCompressionStream", a2), g("useWebWorkers", i2), g("CompressionStream", o2), g("DecompressionStream", c2), g("CompressionStreamZlib", l2), g("DecompressionStreamZlib", u2);
  }
  function g(e2, t2) {
    t2 !== c && (p[e2] = t2);
  }
  function E(e2) {
    return D ? crypto.getRandomValues(e2) : U.getRandomValues(e2);
  }
  function Y(e2, t2, r2, n2, s2, a2) {
    const { ctr: i2, hmac: o2, pending: c2 } = e2, l2 = t2.length - s2;
    let u2;
    for (c2.length && (t2 = te(c2, t2), r2 = (function(e3, t3) {
      if (t3 && t3 > e3.length) {
        const r3 = e3;
        (e3 = new Uint8Array(t3)).set(r3, 0);
      }
      return e3;
    })(r2, l2 - l2 % T)), u2 = 0; u2 <= l2 - T; u2 += T) {
      const e3 = se(Z, re(t2, u2, u2 + T));
      a2 && o2.update(e3);
      const s3 = i2.update(e3);
      a2 || o2.update(s3), r2.set(ne(Z, s3), u2 + n2);
    }
    return e2.pending = re(t2, u2), r2;
  }
  async function $(e2, t2, r2, n2) {
    e2.password = null;
    const s2 = await (async function(e3, t3, r3, n3, s3) {
      if (!G) return v.importKey(t3);
      try {
        return await V.importKey(e3, t3, r3, n3, s3);
      } catch {
        return G = false, v.importKey(t3);
      }
    })("raw", r2, R, false, M), a2 = await (async function(e3, t3, r3) {
      if (!J) return v.pbkdf2(t3, e3.salt, W.iterations, r3);
      try {
        return await V.deriveBits(e3, t3, r3);
      } catch {
        return J = false, v.pbkdf2(t3, e3.salt, W.iterations, r3);
      }
    })(Object.assign({ salt: n2 }, W), s2, 8 * (2 * I[t2] + 2)), i2 = new Uint8Array(a2), o2 = se(Z, re(i2, 0, I[t2])), c2 = se(Z, re(i2, I[t2], 2 * I[t2])), l2 = re(i2, 2 * I[t2]);
    return Object.assign(e2, { keys: { key: o2, authentication: c2, passwordVerification: l2 }, ctr: new H(new q(o2), Array.from(P)), hmac: new K(c2) }), l2;
  }
  function ee(e2, t2) {
    return t2 === c ? (function(e3) {
      if (typeof TextEncoder == u) {
        e3 = unescape(encodeURIComponent(e3));
        const t3 = new Uint8Array(e3.length);
        for (let r2 = 0; r2 < t3.length; r2++) t3[r2] = e3.charCodeAt(r2);
        return t3;
      }
      return new TextEncoder().encode(e3);
    })(e2) : t2;
  }
  function te(e2, t2) {
    let r2 = e2;
    return e2.length + t2.length && (r2 = new Uint8Array(e2.length + t2.length), r2.set(e2, 0), r2.set(t2, e2.length)), r2;
  }
  function re(e2, t2, r2) {
    return e2.subarray(t2, r2);
  }
  function ne(e2, t2) {
    return e2.fromBits(t2);
  }
  function se(e2, t2) {
    return e2.toBits(t2);
  }
  function oe(e2, t2) {
    const r2 = new Uint8Array(t2.length);
    for (let n2 = 0; n2 < t2.length; n2++) r2[n2] = de(e2) ^ t2[n2], ue(e2, r2[n2]);
    return r2;
  }
  function ce(e2, t2) {
    const r2 = new Uint8Array(t2.length);
    for (let n2 = 0; n2 < t2.length; n2++) r2[n2] = de(e2) ^ t2[n2], ue(e2, t2[n2]);
    return r2;
  }
  function le(e2, t2) {
    const r2 = [305419896, 591751049, 878082192];
    Object.assign(e2, { keys: r2, crcKey0: new y(r2[0]), crcKey2: new y(r2[2]) });
    for (let r3 = 0; r3 < t2.length; r3++) ue(e2, t2.charCodeAt(r3));
  }
  function ue(e2, t2) {
    let [r2, n2, s2] = e2.keys;
    e2.crcKey0.append([t2]), r2 = ~e2.crcKey0.get(), n2 = he(Math.imul(he(n2 + fe(r2)), 134775813) + 1), e2.crcKey2.append([n2 >>> 24]), s2 = ~e2.crcKey2.get(), e2.keys = [r2, n2, s2];
  }
  function de(e2) {
    const t2 = 2 | e2.keys[2];
    return fe(Math.imul(t2, 1 ^ t2) >>> 8);
  }
  function fe(e2) {
    return 255 & e2;
  }
  function he(e2) {
    return 4294967295 & e2;
  }
  function me(e2, t2, r2) {
    t2 = be(t2, new TransformStream({ flush: r2 })), Object.defineProperty(e2, "readable", { get: () => t2 });
  }
  function ye(e2, t2, r2, n2, s2, a2) {
    const i2 = t2 && n2 ? n2 : s2 || a2, o2 = r2.deflate64 ? "deflate64-raw" : "deflate-raw";
    try {
      e2 = be(e2, new i2(o2, r2));
    } catch (n3) {
      if (!t2) throw n3;
      if (s2) e2 = be(e2, new s2(o2, r2));
      else {
        if (!a2) throw n3;
        e2 = be(e2, new a2(o2, r2));
      }
    }
    return e2;
  }
  function be(e2, t2) {
    return e2.pipeThrough(t2);
  }
  async function Re(e2, ...t2) {
    try {
      await e2(...t2);
    } catch {
    }
  }
  function We(e2, t2) {
    return { run: () => (async function({ options: e3, readable: t3, writable: r2, onTaskFinished: n2 }, s2) {
      let a2;
      try {
        if (!e3.useCompressionStream) try {
          await void 0;
        } catch {
          e3.useCompressionStream = true;
        }
        a2 = new Ae(e3, s2), await t3.pipeThrough(a2).pipeTo(r2, { preventClose: true, preventAbort: true });
        const { signature: n3, inputSize: i2, outputSize: o2 } = a2;
        return { signature: n3, inputSize: i2, outputSize: o2 };
      } catch (e4) {
        throw a2 && (e4.outputSize = a2.outputSize), e4;
      } finally {
        n2();
      }
    })(e2, t2) };
  }
  function Me(e2, t2) {
    const { baseURI: r2, chunkSize: n2 } = t2;
    let { wasmURI: s2 } = t2;
    if (!e2.interface) {
      let a2;
      typeof s2 == d && (s2 = s2());
      try {
        a2 = je(e2.workerURI, r2, e2);
      } catch {
        return _e = false, We(e2, t2);
      }
      Object.assign(e2, { worker: a2, interface: { run: () => (async function(e3, t3) {
        let r3, n3;
        const s3 = new Promise((e4, t4) => {
          r3 = e4, n3 = t4;
        });
        Object.assign(e3, { reader: null, writer: null, resolveResult: r3, rejectResult: n3, result: s3 });
        const { readable: a3, options: i2 } = e3, { writable: o2, closed: c2 } = (function(e4) {
          const { writable: t4, readable: r4 } = new TransformStream(), n4 = r4.pipeTo(e4, { preventClose: true });
          return { writable: t4, closed: n4 };
        })(e3.writable), l2 = Ie({ type: Se, options: i2, config: t3, readable: a3, writable: o2 }, e3);
        l2 || Object.assign(e3, { reader: a3.getReader(), writer: o2.getWriter() });
        const u2 = await s3;
        l2 || await o2.getWriter().close();
        return await c2, u2;
      })(e2, { chunkSize: n2, wasmURI: s2, baseURI: r2 }) } });
    }
    return e2.interface;
  }
  function je(e2, t2, r2, n2, s2 = true) {
    let a2, i2, o2;
    if (Fe === c) {
      const l2 = typeof e2 == d;
      i2 = l2 ? e2(s2) : e2;
      const u2 = i2.startsWith("data:"), f2 = i2.startsWith("blob:");
      if (u2 || f2) {
        n2 === c && (n2 = false), n2 && (o2 = De);
        try {
          a2 = new Worker(i2, o2);
        } catch (s3) {
          if (f2) try {
            URL.revokeObjectURL(i2);
          } catch {
          }
          if (l2 && f2) return je(e2, t2, r2, n2, false);
          if (n2) throw s3;
          return je(e2, t2, r2, true, false);
        }
      } else {
        n2 === c && (n2 = true), n2 && (o2 = De);
        try {
          i2 = new URL(i2, t2);
        } catch {
        }
        try {
          a2 = new Worker(i2, o2);
        } catch (a3) {
          if (n2) throw a3;
          return je(e2, t2, r2, false, s2);
        }
      }
      Fe = i2, Oe = o2;
    } else a2 = new Worker(Fe, Oe);
    return a2.addEventListener("message", (e3) => (async function({ data: e4 }, t3) {
      const { type: r3, value: n3, messageId: s3, result: a3, error: i3 } = e4, { reader: o3, writer: c2, resolveResult: l2, rejectResult: u2, onTaskFinished: d2 } = t3;
      try {
        if (i3) {
          const { message: e5, stack: t4, code: r4, name: n4, outputSize: s4 } = i3, a4 = new Error(e5);
          Object.assign(a4, { stack: t4, code: r4, name: n4, outputSize: s4 }), f2(a4);
        } else {
          if (r3 == ke) {
            const { value: e5, done: r4 } = await o3.read();
            Ie({ type: ze, value: e5, done: r4, messageId: s3 }, t3);
          }
          r3 == ze && (await c2.ready, await c2.write(new Uint8Array(n3)), Ie({ type: "ack", messageId: s3 }, t3)), r3 == xe && f2(null, a3);
        }
      } catch (i4) {
        Ie({ type: xe, messageId: s3 }, t3), f2(i4);
      }
      function f2(e5, t4) {
        e5 ? u2(e5) : l2(t4), c2 && c2.releaseLock(), d2();
      }
    })(e3, r2)), a2;
  }
  function Ie(e2, { worker: t2, writer: r2, onTaskFinished: n2, transferStreams: s2 }) {
    try {
      const { value: r3, readable: n3, writable: a2 } = e2, i2 = [];
      if (r3 && (e2.value = r3, i2.push(e2.value.buffer)), s2 && Ee ? (n3 && i2.push(n3), a2 && i2.push(a2)) : e2.readable = e2.writable = null, i2.length) try {
        return t2.postMessage(e2, i2), true;
      } catch {
        Ee = false, e2.readable = e2.writable = null, t2.postMessage(e2);
      }
      else t2.postMessage(e2);
    } catch (e3) {
      throw r2 && r2.releaseLock(), n2(), e3;
    }
  }
  async function Ve(e2, t2) {
    const { options: r2, config: n2 } = t2, { transferStreams: s2, useWebWorkers: a2, useCompressionStream: i2, compressed: o2, signed: l2, encrypted: u2 } = r2, { workerURI: d2, maxWorkers: f2 } = n2;
    t2.transferStreams = s2 || s2 === c;
    const h2 = !(o2 || l2 || u2 || t2.transferStreams);
    return t2.useWebWorkers = !h2 && (a2 || a2 === c && n2.useWebWorkers), t2.workerURI = t2.useWebWorkers && d2 ? d2 : c, r2.useCompressionStream = i2 || i2 === c && n2.useCompressionStream, (await (async function() {
      const r3 = Be.find((e3) => !e3.busy);
      if (r3) return Ne(r3), new Te(r3, e2, t2, p2);
      if (Be.length < f2) {
        const r4 = { indexWorker: Le };
        return Le++, Be.push(r4), new Te(r4, e2, t2, p2);
      }
      return new Promise((r4) => Pe.push({ resolve: r4, stream: e2, workerOptions: t2 }));
    })()).run();
    function p2(e3) {
      if (Pe.length) {
        const [{ resolve: t3, stream: r3, workerOptions: n3 }] = Pe.splice(0, 1);
        t3(new Te(e3, r3, n3, p2));
      } else e3.worker ? (Ne(e3), (function(e4, t3) {
        const { config: r3 } = t3, { terminateWorkerTimeout: n3 } = r3;
        Number.isFinite(n3) && n3 >= 0 && (e4.terminated ? e4.terminated = false : e4.terminateTimeout = setTimeout(async () => {
          Be = Be.filter((t4) => t4 != e4);
          try {
            await e4.terminate();
          } catch {
          }
        }, n3));
      })(e3, t2)) : Be = Be.filter((t3) => t3 != e3);
    }
  }
  function Ne(e2) {
    const { terminateTimeout: t2 } = e2;
    t2 && (clearTimeout(t2), e2.terminateTimeout = null);
  }
  async function tt(e2, t2) {
    if (!e2.init || e2.initialized) return Promise.resolve();
    await e2.init(t2);
  }
  function rt(e2, t2, r2, n2) {
    return e2.readUint8Array(t2, r2, n2);
  }
  function at(e2, t2) {
    return t2 && "cp437" == t2.trim().toLowerCase() ? (function(e3) {
      if (st) {
        let t3 = "";
        for (let r2 = 0; r2 < e3.length; r2++) t3 += nt[e3[r2]];
        return t3;
      }
      return new TextDecoder().decode(e3);
    })(e2) : new TextDecoder(t2).decode(e2);
  }
  function Ct(e2, t2, r2) {
    const n2 = e2.rawBitFlag = Vt(t2, r2 + 2), s2 = !(1 & ~n2), a2 = Nt(t2, r2 + 6);
    Object.assign(e2, { encrypted: s2, version: Vt(t2, r2), bitFlag: { level: (6 & n2) >> 1, dataDescriptor: !(8 & ~n2), languageEncodingFlag: !(2048 & ~n2) }, rawLastModDate: a2, lastModDate: Bt(a2), filenameLength: Vt(t2, r2 + 22), extraFieldLength: Vt(t2, r2 + 24) });
  }
  function Rt(e2, t2, r2, n2, s2) {
    const { rawExtraField: a2 } = t2, i2 = t2.extraField = /* @__PURE__ */ new Map(), o2 = qt(new Uint8Array(a2));
    let c2 = 0;
    try {
      for (; c2 < a2.length; ) {
        const e3 = Vt(o2, c2), t3 = Vt(o2, c2 + 2);
        i2.set(e3, { type: e3, data: a2.slice(c2 + 4, c2 + 4 + t3) }), c2 += 4 + t3;
      }
    } catch {
    }
    const l2 = Vt(r2, n2 + 4);
    Object.assign(t2, { signature: Nt(r2, n2 + 10), compressedSize: Nt(r2, n2 + 14), uncompressedSize: Nt(r2, n2 + 18) });
    const u2 = i2.get(1);
    u2 && (!(function(e3, t3) {
      t3.zip64 = true;
      const r3 = qt(e3.data), n3 = Ft.filter(([e4, r4]) => t3[e4] == r4);
      for (let s3 = 0, a3 = 0; s3 < n3.length; s3++) {
        const [i3, o3] = n3[s3];
        if (t3[i3] == o3) {
          const n4 = Ot[o3];
          t3[i3] = e3[i3] = n4.getValue(r3, a3), a3 += n4.bytes;
        } else if (e3[i3]) throw new Error(xt);
      }
    })(u2, t2), t2.extraFieldZip64 = u2);
    const d2 = i2.get(28789);
    d2 && (Wt(d2, it, ot, t2, e2), t2.extraFieldUnicodePath = d2);
    const f2 = i2.get(25461);
    f2 && (Wt(f2, ct, lt, t2, e2), t2.extraFieldUnicodeComment = f2);
    const h2 = i2.get(39169);
    h2 ? (!(function(e3, t3, r3) {
      const n3 = qt(e3.data), s3 = Lt(n3, 4);
      Object.assign(e3, { vendorVersion: Lt(n3, 0), vendorId: Lt(n3, 2), strength: s3, originalCompressionMethod: r3, compressionMethod: Vt(n3, 5) }), t3.compressionMethod = e3.compressionMethod;
    })(h2, t2, l2), t2.extraFieldAES = h2) : t2.compressionMethod = l2;
    const p2 = i2.get(10);
    p2 && (!(function(e3, t3) {
      const r3 = qt(e3.data);
      let n3, s3 = 4;
      try {
        for (; s3 < e3.data.length && !n3; ) {
          const t4 = Vt(r3, s3), a3 = Vt(r3, s3 + 2);
          1 == t4 && (n3 = e3.data.slice(s3 + 4, s3 + 4 + a3)), s3 += 4 + a3;
        }
      } catch {
      }
      try {
        if (n3 && 24 == n3.length) {
          const r4 = qt(n3), s4 = r4.getBigUint64(0, true), a3 = r4.getBigUint64(8, true), i3 = r4.getBigUint64(16, true);
          Object.assign(e3, { rawLastModDate: s4, rawLastAccessDate: a3, rawCreationDate: i3 });
          const o3 = Pt(s4), c3 = Pt(a3), l3 = { lastModDate: o3, lastAccessDate: c3, creationDate: Pt(i3) };
          Object.assign(e3, l3), Object.assign(t3, l3);
        }
      } catch {
      }
    })(p2, t2), t2.extraFieldNTFS = p2);
    const w2 = i2.get(30805);
    if (w2) Mt(w2, t2, false), t2.extraFieldUnix = w2;
    else {
      const e3 = i2.get(30837);
      e3 && (Mt(e3, t2, true), t2.extraFieldInfoZip = e3);
    }
    const g2 = i2.get(21589);
    g2 && (!(function(e3, t3, r3) {
      const n3 = qt(e3.data), s3 = Lt(n3, 0), a3 = [], i3 = [];
      r3 ? (1 & ~s3 || (a3.push(pt), i3.push(wt)), 2 & ~s3 || (a3.push(gt), i3.push(mt)), 4 & ~s3 || (a3.push(yt), i3.push(bt))) : e3.data.length >= 5 && (a3.push(pt), i3.push(wt));
      let o3 = 1;
      a3.forEach((r4, s4) => {
        if (e3.data.length >= o3 + 4) {
          const a4 = Nt(n3, o3);
          t3[r4] = e3[r4] = new Date(1e3 * a4);
          const c3 = i3[s4];
          e3[c3] = a4;
        }
        o3 += 4;
      });
    })(g2, t2, s2), t2.extraFieldExtendedTimestamp = g2);
    const m2 = i2.get(6534);
    m2 && (t2.extraFieldUSDZ = m2);
  }
  function Wt(e2, t2, r2, n2, s2) {
    const a2 = qt(e2.data), i2 = new y();
    i2.append(s2[r2]);
    const o2 = qt(new Uint8Array(4));
    o2.setUint32(0, i2.get(), true);
    const c2 = Nt(a2, 1);
    Object.assign(e2, { version: Lt(a2, 0), [t2]: at(e2.data.subarray(5)), valid: !s2.bitFlag.languageEncodingFlag && c2 == Nt(o2, 0) }), e2.valid && (n2[t2] = e2[t2], n2[t2 + "UTF8"] = true);
  }
  function Mt(e2, t2, r2) {
    try {
      const n2 = qt(new Uint8Array(e2.data));
      let s2 = 0;
      const a2 = Lt(n2, s2++), i2 = Lt(n2, s2++), o2 = e2.data.subarray(s2, s2 + i2);
      s2 += i2;
      const l2 = jt(o2), u2 = Lt(n2, s2++), d2 = e2.data.subarray(s2, s2 + u2);
      s2 += u2;
      const f2 = jt(d2);
      let h2 = c;
      if (!r2 && s2 + 2 <= e2.data.length) {
        const t3 = e2.data;
        h2 = new DataView(t3.buffer, t3.byteOffset + s2, 2).getUint16(0, true);
      }
      Object.assign(e2, { version: a2, uid: l2, gid: f2, unixMode: h2 }), l2 !== c && (t2.uid = l2), f2 !== c && (t2.gid = f2), h2 !== c && (t2.unixMode = h2);
    } catch {
    }
  }
  function jt(e2) {
    const t2 = new Uint8Array(4);
    t2.set(e2, 0);
    return new DataView(t2.buffer, t2.byteOffset, 4).getUint32(0, true);
  }
  function It(e2, t2, r2) {
    return t2[r2] === c ? e2.options[r2] : t2[r2];
  }
  function Bt(e2) {
    const r2 = (4294901760 & e2) >> 16, n2 = e2 & t;
    try {
      return new Date(1980 + ((65024 & r2) >> 9), ((480 & r2) >> 5) - 1, 31 & r2, (63488 & n2) >> 11, (2016 & n2) >> 5, 2 * (31 & n2), 0);
    } catch {
    }
  }
  function Pt(e2) {
    return new Date(Number(e2 / BigInt(1e4) - BigInt(116444736e5)));
  }
  function Lt(e2, t2) {
    return e2.getUint8(t2);
  }
  function Vt(e2, t2) {
    return e2.getUint16(t2, true);
  }
  function Nt(e2, t2) {
    return e2.getUint32(t2, true);
  }
  function Zt(e2, t2) {
    return Number(e2.getBigUint64(t2, true));
  }
  function qt(e2) {
    return new DataView(e2.buffer);
  }
  var import_meta, e, t, r, n, s, a, i, o, c, l, u, d, f, h, p, m, y, b, S, k, z, x, U, A, v, D, _, F, O, T, C, R, W, M, j, I, B, P, L, V, N, Z, q, H, K, G, J, Q, X, ae, ie, pe, we, ge, Se, ke, ze, xe, Ue, Ae, ve, De, _e, Fe, Oe, Ee, Te, Ce, Be, Pe, Le, Ze, qe, He, Ke, Ge, Je, Qe, Xe, Ye, $e, et, nt, st, it, ot, ct, lt, ut, dt, ft, ht, pt, wt, gt, mt, yt, bt, St, kt, zt, xt, Ut, At, vt, Dt, _t, Ft, Ot, Et, Tt;
  var init_zip = __esm({
    "../fol/vendor/zip.js"() {
      import_meta = {};
      e = 4294967295;
      t = 65535;
      r = 134695760;
      n = r;
      s = 33639248;
      a = 101075792;
      i = 22;
      o = 16384;
      c = void 0;
      l = 1 / 0;
      u = "undefined";
      d = "function";
      f = 2;
      try {
        typeof navigator != u && navigator.hardwareConcurrency && (f = navigator.hardwareConcurrency);
      } catch {
      }
      h = { workerURI: "./core/web-worker-wasm.js", wasmURI: "./core/streams/zlib-wasm/zlib-streams.wasm", chunkSize: 65536, maxWorkers: f, terminateWorkerTimeout: 5e3, useWebWorkers: true, useCompressionStream: true, CompressionStream: typeof CompressionStream != u && CompressionStream, DecompressionStream: typeof DecompressionStream != u && DecompressionStream };
      p = Object.assign({}, h);
      m = [];
      for (let e2 = 0; e2 < 256; e2++) {
        let t2 = e2;
        for (let e3 = 0; e3 < 8; e3++) 1 & t2 ? t2 = t2 >>> 1 ^ 3988292384 : t2 >>>= 1;
        m[e2] = t2;
      }
      y = class {
        constructor(e2) {
          this.crc = e2 || -1;
        }
        append(e2) {
          let t2 = 0 | this.crc;
          for (let r2 = 0, n2 = 0 | e2.length; r2 < n2; r2++) t2 = t2 >>> 8 ^ m[255 & (t2 ^ e2[r2])];
          this.crc = t2;
        }
        get() {
          return ~this.crc;
        }
      };
      b = class extends TransformStream {
        constructor() {
          let e2;
          const t2 = new y();
          super({ transform(e3, r2) {
            t2.append(e3), r2.enqueue(e3);
          }, flush() {
            const r2 = new Uint8Array(4);
            new DataView(r2.buffer).setUint32(0, t2.get()), e2.value = r2;
          } }), e2 = this;
        }
      };
      S = { concat(e2, t2) {
        if (0 === e2.length || 0 === t2.length) return e2.concat(t2);
        const r2 = e2[e2.length - 1], n2 = S.getPartial(r2);
        return 32 === n2 ? e2.concat(t2) : S._shiftRight(t2, n2, 0 | r2, e2.slice(0, e2.length - 1));
      }, bitLength(e2) {
        const t2 = e2.length;
        if (0 === t2) return 0;
        const r2 = e2[t2 - 1];
        return 32 * (t2 - 1) + S.getPartial(r2);
      }, clamp(e2, t2) {
        if (32 * e2.length < t2) return e2;
        const r2 = (e2 = e2.slice(0, Math.ceil(t2 / 32))).length;
        return t2 &= 31, r2 > 0 && t2 && (e2[r2 - 1] = S.partial(t2, e2[r2 - 1] & 2147483648 >> t2 - 1, 1)), e2;
      }, partial: (e2, t2, r2) => 32 === e2 ? t2 : (r2 ? 0 | t2 : t2 << 32 - e2) + 1099511627776 * e2, getPartial: (e2) => Math.round(e2 / 1099511627776) || 32, _shiftRight(e2, t2, r2, n2) {
        for (void 0 === n2 && (n2 = []); t2 >= 32; t2 -= 32) n2.push(r2), r2 = 0;
        if (0 === t2) return n2.concat(e2);
        for (let s3 = 0; s3 < e2.length; s3++) n2.push(r2 | e2[s3] >>> t2), r2 = e2[s3] << 32 - t2;
        const s2 = e2.length ? e2[e2.length - 1] : 0, a2 = S.getPartial(s2);
        return n2.push(S.partial(t2 + a2 & 31, t2 + a2 > 32 ? r2 : n2.pop(), 1)), n2;
      } };
      k = { bytes: { fromBits(e2) {
        const t2 = S.bitLength(e2) / 8, r2 = new Uint8Array(t2);
        let n2;
        for (let s2 = 0; s2 < t2; s2++) 3 & s2 || (n2 = e2[s2 / 4]), r2[s2] = n2 >>> 24, n2 <<= 8;
        return r2;
      }, toBits(e2) {
        const t2 = [];
        let r2, n2 = 0;
        for (r2 = 0; r2 < e2.length; r2++) n2 = n2 << 8 | e2[r2], 3 & ~r2 || (t2.push(n2), n2 = 0);
        return 3 & r2 && t2.push(S.partial(8 * (3 & r2), n2)), t2;
      } } };
      z = { sha1: class {
        constructor(e2) {
          const t2 = this;
          t2.blockSize = 512, t2._init = [1732584193, 4023233417, 2562383102, 271733878, 3285377520], t2._key = [1518500249, 1859775393, 2400959708, 3395469782], e2 ? (t2._h = e2._h.slice(0), t2._buffer = e2._buffer.slice(0), t2._length = e2._length) : t2.reset();
        }
        reset() {
          const e2 = this;
          return e2._h = e2._init.slice(0), e2._buffer = [], e2._length = 0, e2;
        }
        update(e2) {
          const t2 = this;
          "string" == typeof e2 && (e2 = k.utf8String.toBits(e2));
          const r2 = t2._buffer = S.concat(t2._buffer, e2), n2 = t2._length, s2 = t2._length = n2 + S.bitLength(e2);
          if (s2 > 9007199254740991) throw new Error("Cannot hash more than 2^53 - 1 bits");
          const a2 = new Uint32Array(r2);
          let i2 = 0;
          for (let e3 = t2.blockSize + n2 - (t2.blockSize + n2 & t2.blockSize - 1); e3 <= s2; e3 += t2.blockSize) t2._block(a2.subarray(16 * i2, 16 * (i2 + 1))), i2 += 1;
          return r2.splice(0, 16 * i2), t2;
        }
        finalize() {
          const e2 = this;
          let t2 = e2._buffer;
          const r2 = e2._h;
          t2 = S.concat(t2, [S.partial(1, 1)]);
          for (let e3 = t2.length + 2; 15 & e3; e3++) t2.push(0);
          for (t2.push(Math.floor(e2._length / 4294967296)), t2.push(0 | e2._length); t2.length; ) e2._block(t2.splice(0, 16));
          return e2.reset(), r2;
        }
        _f(e2, t2, r2, n2) {
          return e2 <= 19 ? t2 & r2 | ~t2 & n2 : e2 <= 39 ? t2 ^ r2 ^ n2 : e2 <= 59 ? t2 & r2 | t2 & n2 | r2 & n2 : e2 <= 79 ? t2 ^ r2 ^ n2 : void 0;
        }
        _S(e2, t2) {
          return t2 << e2 | t2 >>> 32 - e2;
        }
        _block(e2) {
          const t2 = this, r2 = t2._h, n2 = Array(80);
          for (let t3 = 0; t3 < 16; t3++) n2[t3] = e2[t3];
          let s2 = r2[0], a2 = r2[1], i2 = r2[2], o2 = r2[3], c2 = r2[4];
          for (let e3 = 0; e3 <= 79; e3++) {
            e3 >= 16 && (n2[e3] = t2._S(1, n2[e3 - 3] ^ n2[e3 - 8] ^ n2[e3 - 14] ^ n2[e3 - 16]));
            const r3 = t2._S(5, s2) + t2._f(e3, a2, i2, o2) + c2 + n2[e3] + t2._key[Math.floor(e3 / 20)] | 0;
            c2 = o2, o2 = i2, i2 = t2._S(30, a2), a2 = s2, s2 = r3;
          }
          r2[0] = r2[0] + s2 | 0, r2[1] = r2[1] + a2 | 0, r2[2] = r2[2] + i2 | 0, r2[3] = r2[3] + o2 | 0, r2[4] = r2[4] + c2 | 0;
        }
      } };
      x = { aes: class {
        constructor(e2) {
          const t2 = this;
          t2._tables = [[[], [], [], [], []], [[], [], [], [], []]], t2._tables[0][0][0] || t2._precompute();
          const r2 = t2._tables[0][4], n2 = t2._tables[1], s2 = e2.length;
          let a2, i2, o2, c2 = 1;
          if (4 !== s2 && 6 !== s2 && 8 !== s2) throw new Error("invalid aes key size");
          for (t2._key = [i2 = e2.slice(0), o2 = []], a2 = s2; a2 < 4 * s2 + 28; a2++) {
            let e3 = i2[a2 - 1];
            (a2 % s2 === 0 || 8 === s2 && a2 % s2 === 4) && (e3 = r2[e3 >>> 24] << 24 ^ r2[e3 >> 16 & 255] << 16 ^ r2[e3 >> 8 & 255] << 8 ^ r2[255 & e3], a2 % s2 === 0 && (e3 = e3 << 8 ^ e3 >>> 24 ^ c2 << 24, c2 = c2 << 1 ^ 283 * (c2 >> 7))), i2[a2] = i2[a2 - s2] ^ e3;
          }
          for (let e3 = 0; a2; e3++, a2--) {
            const t3 = i2[3 & e3 ? a2 : a2 - 4];
            o2[e3] = a2 <= 4 || e3 < 4 ? t3 : n2[0][r2[t3 >>> 24]] ^ n2[1][r2[t3 >> 16 & 255]] ^ n2[2][r2[t3 >> 8 & 255]] ^ n2[3][r2[255 & t3]];
          }
        }
        encrypt(e2) {
          return this._crypt(e2, 0);
        }
        decrypt(e2) {
          return this._crypt(e2, 1);
        }
        _precompute() {
          const e2 = this._tables[0], t2 = this._tables[1], r2 = e2[4], n2 = t2[4], s2 = [], a2 = [];
          let i2, o2, c2, l2;
          for (let e3 = 0; e3 < 256; e3++) a2[(s2[e3] = e3 << 1 ^ 283 * (e3 >> 7)) ^ e3] = e3;
          for (let u2 = i2 = 0; !r2[u2]; u2 ^= o2 || 1, i2 = a2[i2] || 1) {
            let a3 = i2 ^ i2 << 1 ^ i2 << 2 ^ i2 << 3 ^ i2 << 4;
            a3 = a3 >> 8 ^ 255 & a3 ^ 99, r2[u2] = a3, n2[a3] = u2, l2 = s2[c2 = s2[o2 = s2[u2]]];
            let d2 = 16843009 * l2 ^ 65537 * c2 ^ 257 * o2 ^ 16843008 * u2, f2 = 257 * s2[a3] ^ 16843008 * a3;
            for (let r3 = 0; r3 < 4; r3++) e2[r3][u2] = f2 = f2 << 24 ^ f2 >>> 8, t2[r3][a3] = d2 = d2 << 24 ^ d2 >>> 8;
          }
          for (let r3 = 0; r3 < 5; r3++) e2[r3] = e2[r3].slice(0), t2[r3] = t2[r3].slice(0);
        }
        _crypt(e2, t2) {
          if (4 !== e2.length) throw new Error("invalid aes block size");
          const r2 = this._key[t2], n2 = r2.length / 4 - 2, s2 = [0, 0, 0, 0], a2 = this._tables[t2], i2 = a2[0], o2 = a2[1], c2 = a2[2], l2 = a2[3], u2 = a2[4];
          let d2, f2, h2, p2 = e2[0] ^ r2[0], w2 = e2[t2 ? 3 : 1] ^ r2[1], g2 = e2[2] ^ r2[2], m2 = e2[t2 ? 1 : 3] ^ r2[3], y2 = 4;
          for (let e3 = 0; e3 < n2; e3++) d2 = i2[p2 >>> 24] ^ o2[w2 >> 16 & 255] ^ c2[g2 >> 8 & 255] ^ l2[255 & m2] ^ r2[y2], f2 = i2[w2 >>> 24] ^ o2[g2 >> 16 & 255] ^ c2[m2 >> 8 & 255] ^ l2[255 & p2] ^ r2[y2 + 1], h2 = i2[g2 >>> 24] ^ o2[m2 >> 16 & 255] ^ c2[p2 >> 8 & 255] ^ l2[255 & w2] ^ r2[y2 + 2], m2 = i2[m2 >>> 24] ^ o2[p2 >> 16 & 255] ^ c2[w2 >> 8 & 255] ^ l2[255 & g2] ^ r2[y2 + 3], y2 += 4, p2 = d2, w2 = f2, g2 = h2;
          for (let e3 = 0; e3 < 4; e3++) s2[t2 ? 3 & -e3 : e3] = u2[p2 >>> 24] << 24 ^ u2[w2 >> 16 & 255] << 16 ^ u2[g2 >> 8 & 255] << 8 ^ u2[255 & m2] ^ r2[y2++], d2 = p2, p2 = w2, w2 = g2, g2 = m2, m2 = d2;
          return s2;
        }
      } };
      U = { getRandomValues(e2) {
        const t2 = new Uint32Array(e2.buffer), r2 = (e3) => {
          let t3 = 987654321;
          const r3 = 4294967295;
          return function() {
            t3 = 36969 * (65535 & t3) + (t3 >> 16) & r3;
            return (((t3 << 16) + (e3 = 18e3 * (65535 & e3) + (e3 >> 16) & r3) & r3) / 4294967296 + 0.5) * (Math.random() > 0.5 ? 1 : -1);
          };
        };
        for (let n2, s2 = 0; s2 < e2.length; s2 += 4) {
          const e3 = r2(4294967296 * (n2 || Math.random()));
          n2 = 987654071 * e3(), t2[s2 / 4] = 4294967296 * e3() | 0;
        }
        return e2;
      } };
      A = { ctrGladman: class {
        constructor(e2, t2) {
          this._prf = e2, this._initIv = t2, this._iv = t2;
        }
        reset() {
          this._iv = this._initIv;
        }
        update(e2) {
          return this.calculate(this._prf, e2, this._iv);
        }
        incWord(e2) {
          if (255 & ~(e2 >> 24)) e2 += 1 << 24;
          else {
            let t2 = e2 >> 16 & 255, r2 = e2 >> 8 & 255, n2 = 255 & e2;
            255 === t2 ? (t2 = 0, 255 === r2 ? (r2 = 0, 255 === n2 ? n2 = 0 : ++n2) : ++r2) : ++t2, e2 = 0, e2 += t2 << 16, e2 += r2 << 8, e2 += n2;
          }
          return e2;
        }
        incCounter(e2) {
          0 === (e2[0] = this.incWord(e2[0])) && (e2[1] = this.incWord(e2[1]));
        }
        calculate(e2, t2, r2) {
          let n2;
          if (!(n2 = t2.length)) return [];
          const s2 = S.bitLength(t2);
          for (let s3 = 0; s3 < n2; s3 += 4) {
            this.incCounter(r2);
            const n3 = e2.encrypt(r2);
            t2[s3] ^= n3[0], t2[s3 + 1] ^= n3[1], t2[s3 + 2] ^= n3[2], t2[s3 + 3] ^= n3[3];
          }
          return S.clamp(t2, s2);
        }
      } };
      v = { importKey: (e2) => new v.hmacSha1(k.bytes.toBits(e2)), pbkdf2(e2, t2, r2, n2) {
        if (r2 = r2 || 1e4, n2 < 0 || r2 < 0) throw new Error("invalid params to pbkdf2");
        const s2 = 1 + (n2 >> 5) << 2;
        let a2, i2, o2, c2, l2;
        const u2 = new ArrayBuffer(s2), d2 = new DataView(u2);
        let f2 = 0;
        const h2 = S;
        for (t2 = k.bytes.toBits(t2), l2 = 1; f2 < (s2 || 1); l2++) {
          for (a2 = i2 = e2.encrypt(h2.concat(t2, [l2])), o2 = 1; o2 < r2; o2++) for (i2 = e2.encrypt(i2), c2 = 0; c2 < i2.length; c2++) a2[c2] ^= i2[c2];
          for (o2 = 0; f2 < (s2 || 1) && o2 < a2.length; o2++) d2.setInt32(f2, a2[o2]), f2 += 4;
        }
        return u2.slice(0, n2 / 8);
      }, hmacSha1: class {
        constructor(e2) {
          const t2 = this, r2 = t2._hash = z.sha1, n2 = [[], []];
          t2._baseHash = [new r2(), new r2()];
          const s2 = t2._baseHash[0].blockSize / 32;
          e2.length > s2 && (e2 = new r2().update(e2).finalize());
          for (let t3 = 0; t3 < s2; t3++) n2[0][t3] = 909522486 ^ e2[t3], n2[1][t3] = 1549556828 ^ e2[t3];
          t2._baseHash[0].update(n2[0]), t2._baseHash[1].update(n2[1]), t2._resultHash = new r2(t2._baseHash[0]);
        }
        reset() {
          const e2 = this;
          e2._resultHash = new e2._hash(e2._baseHash[0]), e2._updated = false;
        }
        update(e2) {
          this._updated = true, this._resultHash.update(e2);
        }
        digest() {
          const e2 = this, t2 = e2._resultHash.finalize(), r2 = new e2._hash(e2._baseHash[1]).update(t2).finalize();
          return e2.reset(), r2;
        }
        encrypt(e2) {
          if (this._updated) throw new Error("encrypt on already updated hmac called!");
          return this.update(e2), this.digest(e2);
        }
      } };
      D = typeof crypto != u && typeof crypto.getRandomValues == d;
      _ = "Invalid password";
      F = "Invalid signature";
      O = "zipjs-abort-check-password";
      T = 16;
      C = { name: "PBKDF2" };
      R = Object.assign({ hash: { name: "HMAC" } }, C);
      W = Object.assign({ iterations: 1e3, hash: { name: "SHA-1" } }, C);
      M = ["deriveBits"];
      j = [8, 12, 16];
      I = [16, 24, 32];
      B = 10;
      P = [0, 0, 0, 0];
      L = typeof crypto != u;
      V = L && crypto.subtle;
      N = L && typeof V != u;
      Z = k.bytes;
      q = x.aes;
      H = A.ctrGladman;
      K = v.hmacSha1;
      G = L && N && typeof V.importKey == d;
      J = L && N && typeof V.deriveBits == d;
      Q = class extends TransformStream {
        constructor({ password: e2, rawPassword: t2, signed: r2, encryptionStrength: n2, checkPasswordOnly: s2 }) {
          super({ start() {
            Object.assign(this, { ready: new Promise((e3) => this.resolveReady = e3), password: ee(e2, t2), signed: r2, strength: n2 - 1, pending: new Uint8Array() });
          }, async transform(e3, t3) {
            const r3 = this, { password: n3, strength: a2, resolveReady: i2, ready: o2 } = r3;
            n3 ? (await (async function(e4, t4, r4, n4) {
              const s3 = await $(e4, t4, r4, re(n4, 0, j[t4])), a3 = re(n4, j[t4]);
              if (s3[0] != a3[0] || s3[1] != a3[1]) throw new Error(_);
            })(r3, a2, n3, re(e3, 0, j[a2] + 2)), e3 = re(e3, j[a2] + 2), s2 ? t3.error(new Error(O)) : i2()) : await o2;
            const c2 = new Uint8Array(e3.length - B - (e3.length - B) % T);
            t3.enqueue(Y(r3, e3, c2, 0, B, true));
          }, async flush(e3) {
            const { signed: t3, ctr: r3, hmac: n3, pending: s3, ready: a2 } = this;
            if (n3 && r3) {
              await a2;
              const i2 = re(s3, 0, s3.length - B), o2 = re(s3, s3.length - B);
              let c2 = new Uint8Array();
              if (i2.length) {
                const e4 = se(Z, i2);
                n3.update(e4);
                const t4 = r3.update(e4);
                c2 = ne(Z, t4);
              }
              if (t3) {
                const e4 = re(ne(Z, n3.digest()), 0, B);
                for (let t4 = 0; t4 < B; t4++) if (e4[t4] != o2[t4]) throw new Error(F);
              }
              e3.enqueue(c2);
            }
          } });
        }
      };
      X = class extends TransformStream {
        constructor({ password: e2, rawPassword: t2, encryptionStrength: r2 }) {
          let n2;
          super({ start() {
            Object.assign(this, { ready: new Promise((e3) => this.resolveReady = e3), password: ee(e2, t2), strength: r2 - 1, pending: new Uint8Array() });
          }, async transform(e3, t3) {
            const r3 = this, { password: n3, strength: s2, resolveReady: a2, ready: i2 } = r3;
            let o2 = new Uint8Array();
            n3 ? (o2 = await (async function(e4, t4, r4) {
              const n4 = E(new Uint8Array(j[t4])), s3 = await $(e4, t4, r4, n4);
              return te(n4, s3);
            })(r3, s2, n3), a2()) : await i2;
            const c2 = new Uint8Array(o2.length + e3.length - e3.length % T);
            c2.set(o2, 0), t3.enqueue(Y(r3, e3, c2, o2.length, 0));
          }, async flush(e3) {
            const { ctr: t3, hmac: r3, pending: s2, ready: a2 } = this;
            if (r3 && t3) {
              await a2;
              let i2 = new Uint8Array();
              if (s2.length) {
                const e4 = t3.update(se(Z, s2));
                r3.update(e4), i2 = ne(Z, e4);
              }
              n2.signature = ne(Z, r3.digest()).slice(0, B), e3.enqueue(te(i2, n2.signature));
            }
          } }), n2 = this;
        }
      };
      ae = class extends TransformStream {
        constructor({ password: e2, passwordVerification: t2, checkPasswordOnly: r2 }) {
          super({ start() {
            Object.assign(this, { password: e2, passwordVerification: t2 }), le(this, e2);
          }, transform(e3, t3) {
            const n2 = this;
            if (n2.password) {
              const t4 = oe(n2, e3.subarray(0, 12));
              if (n2.password = null, t4.at(-1) != n2.passwordVerification) throw new Error(_);
              e3 = e3.subarray(12);
            }
            r2 ? t3.error(new Error(O)) : t3.enqueue(oe(n2, e3));
          } });
        }
      };
      ie = class extends TransformStream {
        constructor({ password: e2, passwordVerification: t2 }) {
          super({ start() {
            Object.assign(this, { password: e2, passwordVerification: t2 }), le(this, e2);
          }, transform(e3, t3) {
            const r2 = this;
            let n2, s2;
            if (r2.password) {
              r2.password = null;
              const t4 = E(new Uint8Array(12));
              t4[11] = r2.passwordVerification, n2 = new Uint8Array(e3.length + t4.length), n2.set(ce(r2, t4), 0), s2 = 12;
            } else n2 = new Uint8Array(e3.length), s2 = 0;
            n2.set(ce(r2, e3), s2), t3.enqueue(n2);
          } });
        }
      };
      pe = "Invalid uncompressed size";
      we = class extends TransformStream {
        constructor(e2, { chunkSize: t2, CompressionStreamZlib: r2, CompressionStream: n2 }) {
          super({});
          const { compressed: s2, encrypted: a2, useCompressionStream: i2, zipCrypto: o2, signed: c2, level: l2 } = e2, u2 = this;
          let d2, f2, h2 = super.readable;
          a2 && !o2 || !c2 || (d2 = new b(), h2 = be(h2, d2)), s2 && (h2 = ye(h2, i2, { level: l2, chunkSize: t2 }, n2, r2, n2)), a2 && (o2 ? h2 = be(h2, new ie(e2)) : (f2 = new X(e2), h2 = be(h2, f2))), me(u2, h2, () => {
            let e3;
            a2 && !o2 && (e3 = f2.signature), a2 && !o2 || !c2 || (e3 = new DataView(d2.value.buffer).getUint32(0)), u2.signature = e3;
          });
        }
      };
      ge = class extends TransformStream {
        constructor(e2, { chunkSize: t2, DecompressionStreamZlib: r2, DecompressionStream: n2 }) {
          super({});
          const { zipCrypto: s2, encrypted: a2, signed: i2, signature: o2, compressed: c2, useCompressionStream: l2, deflate64: u2 } = e2;
          let d2, f2, h2 = super.readable;
          a2 && (s2 ? h2 = be(h2, new ae(e2)) : (f2 = new Q(e2), h2 = be(h2, f2))), c2 && (h2 = ye(h2, l2, { chunkSize: t2, deflate64: u2 }, n2, r2, n2)), a2 && !s2 || !i2 || (d2 = new b(), h2 = be(h2, d2)), me(this, h2, () => {
            if ((!a2 || s2) && i2) {
              const e3 = new DataView(d2.value.buffer);
              if (o2 != e3.getUint32(0, false)) throw new Error(F);
            }
          });
        }
      };
      Se = "start";
      ke = "pull";
      ze = "data";
      xe = "close";
      Ue = "inflate";
      Ae = class extends TransformStream {
        constructor(e2, t2) {
          super({});
          const r2 = this, { codecType: n2 } = e2;
          let s2;
          n2.startsWith("deflate") ? s2 = we : n2.startsWith(Ue) && (s2 = ge), r2.outputSize = 0;
          let a2 = 0;
          const i2 = new s2(e2, t2), o2 = super.readable, l2 = new TransformStream({ transform(e3, t3) {
            e3 && e3.length && (a2 += e3.length, t3.enqueue(e3));
          }, flush() {
            Object.assign(r2, { inputSize: a2 });
          } }), u2 = new TransformStream({ transform(t3, n3) {
            if (t3 && t3.length && (n3.enqueue(t3), r2.outputSize += t3.length, e2.outputSize !== c && r2.outputSize > e2.outputSize)) throw new Error(pe);
          }, flush() {
            const { signature: e3 } = i2;
            Object.assign(r2, { signature: e3, inputSize: a2 });
          } });
          Object.defineProperty(r2, "readable", { get: () => o2.pipeThrough(l2).pipeThrough(i2).pipeThrough(u2) });
        }
      };
      ve = class extends TransformStream {
        constructor(e2) {
          let t2;
          super({ transform: function r2(n2, s2) {
            if (t2) {
              const e3 = new Uint8Array(t2.length + n2.length);
              e3.set(t2), e3.set(n2, t2.length), n2 = e3, t2 = null;
            }
            n2.length > e2 ? (s2.enqueue(n2.slice(0, e2)), r2(n2.slice(e2), s2)) : t2 = n2;
          }, flush(e3) {
            t2 && t2.length && e3.enqueue(t2);
          } });
        }
      };
      De = { type: "module" };
      Ee = true;
      try {
        Ee = typeof structuredClone == d && structuredClone(new DOMException("", "AbortError")).code !== c;
      } catch {
      }
      Te = class {
        constructor(e2, { readable: t2, writable: r2 }, { options: n2, config: s2, streamOptions: a2, useWebWorkers: i2, transferStreams: o2, workerURI: l2 }, d2) {
          const { signal: f2 } = a2;
          return Object.assign(e2, { busy: true, readable: t2.pipeThrough(new ve(s2.chunkSize)).pipeThrough(new Ce(a2), { signal: f2 }), writable: r2, options: Object.assign({}, n2), workerURI: l2, transferStreams: o2, terminate: () => new Promise((t3) => {
            const { worker: r3, busy: n3 } = e2;
            r3 ? (n3 ? e2.resolveTerminated = t3 : (r3.terminate(), t3()), e2.interface = null) : t3();
          }), onTaskFinished() {
            const { resolveTerminated: t3 } = e2;
            t3 && (e2.resolveTerminated = null, e2.terminated = true, e2.worker.terminate(), t3()), e2.busy = false, d2(e2);
          } }), _e === c && (_e = typeof Worker != u), (i2 && _e ? Me : We)(e2, s2);
        }
      };
      Ce = class extends TransformStream {
        constructor({ onstart: e2, onprogress: t2, size: r2, onend: n2 }) {
          let s2 = 0;
          super({ async start() {
            e2 && await Re(e2, r2);
          }, async transform(e3, n3) {
            s2 += e3.length, t2 && await Re(t2, s2, r2), n3.enqueue(e3);
          }, async flush() {
            n2 && await Re(n2, s2);
          } });
        }
      };
      Be = [];
      Pe = [];
      Le = 0;
      Ze = 65536;
      qe = "writable";
      He = class {
        constructor() {
          this.size = 0;
        }
        init() {
          this.initialized = true;
        }
      };
      Ke = class extends He {
        get readable() {
          const e2 = this, { chunkSize: t2 = Ze } = e2, r2 = new ReadableStream({ start() {
            this.chunkOffset = 0;
          }, async pull(n2) {
            const { offset: s2 = 0, size: a2, diskNumberStart: i2 } = r2, { chunkOffset: o2 } = this, l2 = a2 === c ? t2 : Math.min(t2, a2 - o2), u2 = await rt(e2, s2 + o2, l2, i2);
            n2.enqueue(u2), o2 + t2 > a2 || a2 === c && !u2.length && l2 ? n2.close() : this.chunkOffset += t2;
          } });
          return r2;
        }
      };
      Ge = class extends Ke {
        constructor(e2) {
          super(), Object.assign(this, { blob: e2, size: e2.size });
        }
        async readUint8Array(e2, t2) {
          const r2 = this, n2 = e2 + t2, s2 = e2 || n2 < r2.size ? r2.blob.slice(e2, n2) : r2.blob;
          let a2 = await s2.arrayBuffer();
          return a2.byteLength > t2 && (a2 = a2.slice(e2, n2)), new Uint8Array(a2);
        }
      };
      Je = class extends He {
        constructor(e2) {
          super();
          const t2 = new TransformStream(), r2 = [];
          e2 && r2.push(["Content-Type", e2]), Object.defineProperty(this, qe, { get: () => t2.writable }), this.blob = new Response(t2.readable, { headers: r2 }).blob();
        }
        getData() {
          return this.blob;
        }
      };
      Qe = class extends Je {
        constructor(e2) {
          super(e2), Object.assign(this, { encoding: e2, utf8: !e2 || "utf-8" == e2.toLowerCase() });
        }
        async getData() {
          const { encoding: e2, utf8: t2 } = this, r2 = await super.getData();
          if (r2.text && t2) return r2.text();
          {
            const t3 = new FileReader();
            return new Promise((n2, s2) => {
              Object.assign(t3, { onload: ({ target: e3 }) => n2(e3.result), onerror: () => s2(t3.error) }), t3.readAsText(r2, e2);
            });
          }
        }
      };
      Xe = class extends Ke {
        constructor(e2) {
          super(), this.readers = e2;
        }
        async init() {
          const e2 = this, { readers: t2 } = e2;
          e2.lastDiskNumber = 0, e2.lastDiskOffset = 0, await Promise.all(t2.map(async (r2, n2) => {
            await r2.init(), n2 != t2.length - 1 && (e2.lastDiskOffset += r2.size), e2.size += r2.size;
          })), super.init();
        }
        async readUint8Array(e2, t2, r2 = 0) {
          const n2 = this, { readers: s2 } = this;
          let a2, i2 = r2;
          -1 == i2 && (i2 = s2.length - 1);
          let o2 = e2;
          for (; s2[i2] && o2 >= s2[i2].size; ) o2 -= s2[i2].size, i2++;
          const c2 = s2[i2];
          if (c2) {
            const s3 = c2.size;
            if (o2 + t2 <= s3) a2 = await rt(c2, o2, t2);
            else {
              const i3 = s3 - o2;
              a2 = new Uint8Array(t2);
              const l2 = await rt(c2, o2, i3);
              a2.set(l2, 0);
              const u2 = await n2.readUint8Array(e2 + i3, t2 - i3, r2);
              a2.set(u2, i3), l2.length + u2.length < t2 && (a2 = a2.subarray(0, l2.length + u2.length));
            }
          } else a2 = new Uint8Array();
          return n2.lastDiskNumber = Math.max(i2, n2.lastDiskNumber), a2;
        }
      };
      Ye = class extends He {
        constructor(e2, t2 = 4294967295) {
          super();
          const r2 = this;
          let n2, s2, a2;
          Object.assign(r2, { diskNumber: 0, diskOffset: 0, size: 0, maxSize: t2, availableSize: t2 });
          const i2 = new WritableStream({ async write(t3) {
            const { availableSize: i3 } = r2;
            if (a2) t3.length >= i3 ? (await o2(t3.subarray(0, i3)), await c2(), r2.diskOffset += n2.size, r2.diskNumber++, a2 = null, await this.write(t3.subarray(i3))) : await o2(t3);
            else {
              const { value: i4, done: o3 } = await e2.next();
              if (o3 && !i4) throw new Error("Writer iterator completed too soon");
              n2 = i4, n2.size = 0, n2.maxSize && (r2.maxSize = n2.maxSize), r2.availableSize = r2.maxSize, await tt(n2), s2 = i4.writable, a2 = s2.getWriter(), await this.write(t3);
            }
          }, async close() {
            await a2.ready, await c2();
          } });
          async function o2(e3) {
            const t3 = e3.length;
            t3 && (await a2.ready, await a2.write(e3), n2.size += t3, r2.size += t3, r2.availableSize -= t3);
          }
          async function c2() {
            await a2.close();
          }
          Object.defineProperty(r2, qe, { get: () => i2 });
        }
      };
      $e = class {
        constructor(e2) {
          return Array.isArray(e2) && (e2 = new Xe(e2)), e2 instanceof ReadableStream && (e2 = { readable: e2 }), e2;
        }
      };
      et = class {
        constructor(e2) {
          return e2.writable === c && typeof e2.next == d && (e2 = new Ye(e2)), e2 instanceof WritableStream && (e2 = { writable: e2 }), e2.size === c && (e2.size = 0), e2 instanceof Ye || Object.assign(e2, { diskNumber: 0, diskOffset: 0, availableSize: l, maxSize: l }), e2;
        }
      };
      nt = "\0☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼ !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~⌂ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ".split("");
      st = 256 == nt.length;
      it = "filename";
      ot = "rawFilename";
      ct = "comment";
      lt = "rawComment";
      ut = "uncompressedSize";
      dt = "compressedSize";
      ft = "offset";
      ht = "diskNumberStart";
      pt = "lastModDate";
      wt = "rawLastModDate";
      gt = "lastAccessDate";
      mt = "rawLastAccessDate";
      yt = "creationDate";
      bt = "rawCreationDate";
      St = [it, ot, ut, dt, pt, wt, ct, lt, gt, yt, bt, ft, ht, "internalFileAttributes", "externalFileAttributes", "msdosAttributesRaw", "msdosAttributes", "msDosCompatible", "zip64", "encrypted", "version", "versionMadeBy", "zipCrypto", "directory", "executable", "compressionMethod", "signature", "extraField", "extraFieldUnix", "extraFieldInfoZip", "uid", "gid", "unixMode", "setuid", "setgid", "sticky", "bitFlag", "filenameUTF8", "commentUTF8", "rawExtraField", "extraFieldZip64", "extraFieldUnicodePath", "extraFieldUnicodeComment", "extraFieldAES", "extraFieldNTFS", "extraFieldExtendedTimestamp"];
      kt = class {
        constructor(e2) {
          St.forEach((t2) => this[t2] = e2[t2]);
        }
      };
      zt = "File format is not recognized";
      xt = "Zip64 extra field not found";
      Ut = "Compression method not supported";
      At = "Split zip file";
      vt = "Overlapping entry found";
      Dt = "utf-8";
      _t = "cp437";
      Ft = [[ut, e], [dt, e], [ft, e], [ht, t]];
      Ot = { [t]: { getValue: Nt, bytes: 4 }, [e]: { getValue: Zt, bytes: 8 } };
      Et = class {
        constructor(e2, t2 = {}) {
          Object.assign(this, { reader: new $e(e2), options: t2, config: p, readRanges: [] });
        }
        async *getEntriesGenerator(n2 = {}) {
          const l2 = this;
          let { reader: u2 } = l2;
          const { config: d2 } = l2;
          if (await tt(u2), u2.size !== c && u2.readUint8Array || (u2 = new Ge(await new Response(u2.readable).blob()), await tt(u2)), u2.size < i) throw new Error(zt);
          u2.chunkSize = (function(e2) {
            return Math.max(e2.chunkSize, 64);
          })(d2);
          const f2 = await (async function(e2, t2, r2, n3, s2) {
            const a2 = new Uint8Array(4);
            !(function(e3, t3, r3) {
              e3.setUint32(t3, r3, true);
            })(qt(a2), 0, t2);
            const i2 = n3 + s2;
            return await o2(n3) || await o2(Math.min(i2, r2));
            async function o2(t3) {
              const s3 = r2 - t3, i3 = await rt(e2, s3, t3);
              for (let e3 = i3.length - n3; e3 >= 0; e3--) if (i3[e3] == a2[0] && i3[e3 + 1] == a2[1] && i3[e3 + 2] == a2[2] && i3[e3 + 3] == a2[3]) return { offset: s3 + e3, buffer: i3.slice(e3, e3 + n3).buffer };
            }
          })(u2, 101010256, u2.size, i, 1048560);
          if (!f2) {
            throw Nt(qt(await rt(u2, 0, 4))) == r ? new Error(At) : new Error("End of central directory not found");
          }
          const h2 = qt(f2);
          let p2 = Nt(h2, 12), w2 = Nt(h2, 16);
          const g2 = f2.offset, m2 = Vt(h2, 20), y2 = g2 + i + m2;
          let b2 = Vt(h2, 4);
          const S2 = u2.lastDiskNumber || 0;
          let k2 = Vt(h2, 6), z2 = Vt(h2, 8), x2 = 0, U2 = 0;
          if (w2 == e || p2 == e || z2 == t || k2 == t) {
            const r2 = qt(await rt(u2, f2.offset - 20, 20));
            if (117853008 == Nt(r2, 0)) {
              w2 = Zt(r2, 8);
              let n3 = await rt(u2, w2, 56, -1), s2 = qt(n3);
              const i2 = f2.offset - 20 - 56;
              if (Nt(s2, 0) != a && w2 != i2) {
                const e2 = w2;
                w2 = i2, w2 > e2 && (x2 = w2 - e2), n3 = await rt(u2, w2, 56, -1), s2 = qt(n3);
              }
              if (Nt(s2, 0) != a) throw new Error("End of Zip64 central directory locator not found");
              b2 == t && (b2 = Nt(s2, 16)), k2 == t && (k2 = Nt(s2, 20)), z2 == t && (z2 = Zt(s2, 32)), p2 == e && (p2 = Zt(s2, 40)), w2 -= p2;
            }
          }
          if (w2 >= u2.size && (x2 = u2.size - w2 - p2 - i, w2 = u2.size - p2 - i), S2 != b2) throw new Error(At);
          if (w2 < 0) throw new Error(zt);
          let A2 = 0, v2 = await rt(u2, w2, p2, k2), D2 = qt(v2);
          if (p2) {
            const e2 = f2.offset - p2;
            if (Nt(D2, A2) != s && w2 != e2) {
              const t2 = w2;
              w2 = e2, w2 > t2 && (x2 += w2 - t2), v2 = await rt(u2, w2, p2, k2), D2 = qt(v2);
            }
          }
          const _2 = f2.offset - w2 - (u2.lastDiskOffset || 0);
          if (p2 != _2 && _2 >= 0 && (p2 = _2, v2 = await rt(u2, w2, p2, k2), D2 = qt(v2)), w2 < 0 || w2 >= u2.size) throw new Error(zt);
          const F2 = It(l2, n2, "filenameEncoding"), O2 = It(l2, n2, "commentEncoding");
          for (let e2 = 0; e2 < z2; e2++) {
            const r2 = new Tt(u2, d2, l2.options);
            if (Nt(D2, A2) != s) throw new Error("Central directory header not found");
            Ct(r2, D2, A2 + 6);
            const a2 = Boolean(r2.bitFlag.languageEncodingFlag), i2 = A2 + 46, f3 = i2 + r2.filenameLength, h3 = f3 + r2.extraFieldLength, p3 = Vt(D2, A2 + 4), w3 = !(p3 >> 8), g3 = p3 >> 8 == 3, m3 = v2.subarray(i2, f3), y3 = Vt(D2, A2 + 32), b3 = h3 + y3, S3 = v2.subarray(h3, b3), k3 = a2, _3 = a2, E3 = Nt(D2, A2 + 38), T3 = 255 & E3, C2 = { readOnly: Boolean(1 & T3), hidden: Boolean(2 & T3), system: Boolean(4 & T3), directory: Boolean(16 & T3), archive: Boolean(32 & T3) }, R2 = Nt(D2, A2 + 42) + x2, W2 = It(l2, n2, "decodeText") || at, M2 = k3 ? Dt : F2 || _t, j2 = _3 ? Dt : O2 || _t;
            let I2 = W2(m3, M2);
            I2 === c && (I2 = at(m3, M2));
            let B2 = W2(S3, j2);
            B2 === c && (B2 = at(S3, j2)), Object.assign(r2, { versionMadeBy: p3, msDosCompatible: w3, compressedSize: 0, uncompressedSize: 0, commentLength: y3, offset: R2, diskNumberStart: Vt(D2, A2 + 34), internalFileAttributes: Vt(D2, A2 + 36), externalFileAttributes: E3, msdosAttributesRaw: T3, msdosAttributes: C2, rawFilename: m3, filenameUTF8: k3, commentUTF8: _3, rawExtraField: v2.subarray(f3, h3), rawComment: S3, filename: I2, comment: B2 }), U2 = Math.max(R2, U2), Rt(r2, r2, D2, A2 + 6);
            const P2 = r2.externalFileAttributes >> 16 & t;
            r2.unixMode === c && 16877 & P2 && (r2.unixMode = P2);
            const L2 = Boolean(2048 & r2.unixMode), V2 = Boolean(1024 & r2.unixMode), N2 = Boolean(512 & r2.unixMode), Z2 = r2.unixMode !== c ? !!(73 & r2.unixMode) : g3 && !!(73 & P2), q2 = r2.unixMode !== c && (61440 & r2.unixMode) == o, H2 = (61440 & P2) == o;
            Object.assign(r2, { setuid: L2, setgid: V2, sticky: N2, unixExternalUpper: P2, internalFileAttribute: r2.internalFileAttributes, externalFileAttribute: r2.externalFileAttributes, executable: Z2, directory: q2 || H2 || w3 && C2.directory || I2.endsWith("/") && !r2.uncompressedSize, zipCrypto: r2.encrypted && !r2.extraFieldAES });
            const K2 = new kt(r2);
            K2.getData = (e3, t2) => r2.getData(e3, K2, l2.readRanges, t2), K2.arrayBuffer = async (e3) => {
              const t2 = new TransformStream(), [n3] = await Promise.all([new Response(t2.readable).arrayBuffer(), r2.getData(t2, K2, l2.readRanges, e3)]);
              return n3;
            }, A2 = b3;
            const { onprogress: G2 } = n2;
            if (G2) try {
              await G2(e2 + 1, z2, new kt(r2));
            } catch {
            }
            yield K2;
          }
          const E2 = It(l2, n2, "extractPrependedData"), T2 = It(l2, n2, "extractAppendedData");
          return E2 && (l2.prependedData = U2 > 0 ? await rt(u2, 0, U2) : new Uint8Array()), l2.comment = m2 ? await rt(u2, g2 + i, m2) : new Uint8Array(), T2 && (l2.appendedData = y2 < u2.size ? await rt(u2, y2, u2.size - y2) : new Uint8Array()), true;
        }
        async getEntries(e2 = {}) {
          const t2 = [];
          for await (const r2 of this.getEntriesGenerator(e2)) t2.push(r2);
          return t2;
        }
        async close() {
        }
      };
      Tt = class {
        constructor(e2, t2, r2) {
          Object.assign(this, { reader: e2, config: t2, options: r2 });
        }
        async getData(e2, t2, r2, s2 = {}) {
          const a2 = this, { reader: i2, offset: o2, diskNumberStart: l2, extraFieldAES: u2, extraFieldZip64: d2, compressionMethod: f2, config: h2, bitFlag: p2, signature: w2, rawLastModDate: g2, uncompressedSize: m2, compressedSize: y2 } = a2, { dataDescriptor: b2 } = p2, S2 = t2.localDirectory = {}, k2 = qt(await rt(i2, o2, 30, l2));
          let z2 = It(a2, s2, "password"), x2 = It(a2, s2, "rawPassword");
          const U2 = It(a2, s2, "passThrough");
          if (z2 = z2 && z2.length && z2, x2 = x2 && x2.length && x2, u2 && 99 != u2.originalCompressionMethod) throw new Error(Ut);
          if (0 != f2 && 8 != f2 && 9 != f2 && !U2) throw new Error(Ut);
          if (67324752 != Nt(k2, 0)) throw new Error("Local file header not found");
          Ct(S2, k2, 4);
          const { extraFieldLength: A2, filenameLength: v2, lastAccessDate: D2, creationDate: _2 } = S2;
          S2.rawExtraField = A2 ? await rt(i2, o2 + 30 + v2, A2, l2) : new Uint8Array(), Rt(a2, S2, k2, 4, true), Object.assign(t2, { lastAccessDate: D2, creationDate: _2 });
          const F2 = a2.encrypted && S2.encrypted && !U2, E2 = F2 && !u2;
          if (U2 || (t2.zipCrypto = E2), F2) {
            if (!E2 && u2.strength === c) throw new Error("Encryption method not supported");
            if (!z2 && !x2) throw new Error("File contains encrypted entry");
          }
          const T2 = o2 + 30 + v2 + A2, C2 = y2, R2 = i2.readable;
          Object.assign(R2, { diskNumberStart: l2, offset: T2, size: C2 });
          const W2 = It(a2, s2, "signal"), M2 = It(a2, s2, "checkPasswordOnly");
          let j2 = It(a2, s2, "checkOverlappingEntry");
          const I2 = It(a2, s2, "checkOverlappingEntryOnly");
          I2 && (j2 = true);
          const { onstart: B2, onprogress: P2, onend: L2 } = s2, V2 = 9 == f2;
          let N2 = It(a2, s2, "useCompressionStream");
          V2 && (N2 = false);
          const Z2 = { options: { codecType: Ue, password: z2, rawPassword: x2, zipCrypto: E2, encryptionStrength: u2 && u2.strength, signed: It(a2, s2, "checkSignature") && !U2, passwordVerification: E2 && (b2 ? g2 >>> 8 & 255 : w2 >>> 24 & 255), outputSize: U2 ? y2 : m2, signature: w2, compressed: 0 != f2 && !U2, encrypted: a2.encrypted && !U2, useWebWorkers: It(a2, s2, "useWebWorkers"), useCompressionStream: N2, transferStreams: It(a2, s2, "transferStreams"), deflate64: V2, checkPasswordOnly: M2 }, config: h2, streamOptions: { signal: W2, size: C2, onstart: B2, onprogress: P2, onend: L2 } };
          let q2;
          j2 && await (async function({ reader: e3, fileEntry: t3, offset: r3, diskNumberStart: s3, signature: a3, compressedSize: i3, uncompressedSize: o3, dataOffset: c2, dataDescriptor: l3, extraFieldZip64: u3, readRanges: d3 }) {
            let f3 = 0;
            if (s3) for (let t4 = 0; t4 < s3; t4++) {
              f3 += e3.readers[t4].size;
            }
            let h3 = 0;
            l3 && (h3 = u3 ? 20 : 12);
            if (h3) {
              const r4 = await rt(e3, c2 + i3, h3 + 4, s3);
              if (Nt(qt(r4), 0) == n) {
                const e4 = Nt(qt(r4), 4);
                let n2, s4;
                u3 ? (n2 = Zt(qt(r4), 8), s4 = Zt(qt(r4), 16)) : (n2 = Nt(qt(r4), 8), s4 = Nt(qt(r4), 12));
                (t3.encrypted && !t3.zipCrypto || e4 == a3) && n2 == i3 && s4 == o3 && (h3 += 4);
              }
            }
            const p3 = { start: f3 + r3, end: f3 + c2 + i3 + h3, fileEntry: t3 };
            for (const e4 of d3) if (e4.fileEntry != t3 && p3.start >= e4.start && p3.start < e4.end) {
              const t4 = new Error(vt);
              throw t4.overlappingEntry = e4.fileEntry, t4;
            }
            d3.push(p3);
          })({ reader: i2, fileEntry: t2, offset: o2, diskNumberStart: l2, signature: w2, compressedSize: y2, uncompressedSize: m2, dataOffset: T2, dataDescriptor: b2 || S2.bitFlag.dataDescriptor, extraFieldZip64: d2 || S2.extraFieldZip64, readRanges: r2 });
          try {
            if (!I2) {
              M2 && (e2 = new WritableStream()), e2 = new et(e2), await tt(e2, U2 ? y2 : m2), { writable: q2 } = e2;
              const { outputSize: t3 } = await Ve({ readable: R2, writable: q2 }, Z2);
              if (e2.size += t3, t3 != (U2 ? y2 : m2)) throw new Error(pe);
            }
          } catch (t3) {
            if (t3.outputSize !== c && (e2.size += t3.outputSize), !M2 || t3.message != O) throw t3;
          } finally {
            It(a2, s2, "preventClose") || !q2 || q2.locked || await q2.getWriter().close();
          }
          return M2 || I2 ? c : e2.getData ? e2.getData() : q2;
        }
      };
      try {
        w({ baseURI: import_meta.url });
      } catch {
      }
    }
  });

  // ../fol/epub.js
  var epub_exports = {};
  __export(epub_exports, {
    EPUB: () => EPUB
  });
  var NS, MIME, PREFIX, RELATORS, ONIX5, camel, normalizeWhitespace, filterAttribute, getAttributes, getElementText, childGetter, resolveURL, isExternal, pathRelative, pathDirname, replaceSeries, regexEscape, tidy, getPrefixes, getPropertyURL, getMetadata, parseNav, parseNCX, parseClock, MediaOverlay, isUUID, getUUID, getIdentifier, deobfuscate, WebCryptoSHA1, deobfuscators, Encryption, Resources, Loader, getHTMLFragment, getPageSpread, getDisplayOptions, EPUB;
  var init_epub = __esm({
    "../fol/epub.js"() {
      init_epubcfi();
      NS = {
        CONTAINER: "urn:oasis:names:tc:opendocument:xmlns:container",
        XHTML: "http://www.w3.org/1999/xhtml",
        OPF: "http://www.idpf.org/2007/opf",
        EPUB: "http://www.idpf.org/2007/ops",
        DC: "http://purl.org/dc/elements/1.1/",
        DCTERMS: "http://purl.org/dc/terms/",
        ENC: "http://www.w3.org/2001/04/xmlenc#",
        NCX: "http://www.daisy.org/z3986/2005/ncx/",
        XLINK: "http://www.w3.org/1999/xlink",
        SMIL: "http://www.w3.org/ns/SMIL"
      };
      MIME = {
        XML: "application/xml",
        NCX: "application/x-dtbncx+xml",
        XHTML: "application/xhtml+xml",
        HTML: "text/html",
        CSS: "text/css",
        SVG: "image/svg+xml",
        JS: /\/(x-)?(javascript|ecmascript)/
      };
      PREFIX = {
        a11y: "http://www.idpf.org/epub/vocab/package/a11y/#",
        dcterms: "http://purl.org/dc/terms/",
        marc: "http://id.loc.gov/vocabulary/",
        media: "http://www.idpf.org/epub/vocab/overlays/#",
        onix: "http://www.editeur.org/ONIX/book/codelists/current.html#",
        rendition: "http://www.idpf.org/vocab/rendition/#",
        schema: "http://schema.org/",
        xsd: "http://www.w3.org/2001/XMLSchema#",
        msv: "http://www.idpf.org/epub/vocab/structure/magazine/#",
        prism: "http://www.prismstandard.org/specifications/3.0/PRISM_CV_Spec_3.0.htm#"
      };
      RELATORS = {
        art: "artist",
        aut: "author",
        clr: "colorist",
        edt: "editor",
        ill: "illustrator",
        nrt: "narrator",
        trl: "translator",
        pbl: "publisher"
      };
      ONIX5 = {
        "02": "isbn",
        "06": "doi",
        "15": "isbn",
        "26": "doi",
        "34": "issn"
      };
      camel = (x2) => x2.toLowerCase().replace(/[-:](.)/g, (_2, g2) => g2.toUpperCase());
      normalizeWhitespace = (str) => str ? str.replace(/[\t\n\f\r ]+/g, " ").replace(/^[\t\n\f\r ]+/, "").replace(/[\t\n\f\r ]+$/, "") : "";
      filterAttribute = (attr, value, isList) => isList ? (el) => el.getAttribute(attr)?.split(/\s/)?.includes(value) : typeof value === "function" ? (el) => value(el.getAttribute(attr)) : (el) => el.getAttribute(attr) === value;
      getAttributes = (...xs) => (el) => el ? Object.fromEntries(xs.map((x2) => [camel(x2), el.getAttribute(x2)])) : null;
      getElementText = (el) => normalizeWhitespace(el?.textContent);
      childGetter = (doc, ns) => {
        const useNS = doc.lookupNamespaceURI(null) === ns || doc.lookupPrefix(ns);
        const f2 = useNS ? (el, name) => (el2) => el2.namespaceURI === ns && el2.localName === name : (el, name) => (el2) => el2.localName === name;
        return {
          $: (el, name) => [...el.children].find(f2(el, name)),
          $$: (el, name) => [...el.children].filter(f2(el, name)),
          $$$: useNS ? (el, name) => [...el.getElementsByTagNameNS(ns, name)] : (el, name) => [...el.getElementsByTagName(name)]
        };
      };
      resolveURL = (url, relativeTo) => {
        try {
          if (relativeTo.includes(":")) return new URL(url, relativeTo);
          const root = "https://invalid.invalid/";
          const obj = new URL(url, root + relativeTo);
          obj.search = "";
          return decodeURI(obj.href.replace(root, ""));
        } catch (e2) {
          console.warn(e2);
          return url;
        }
      };
      isExternal = (uri) => /^(?!blob)\w+:/i.test(uri);
      pathRelative = (from, to) => {
        if (!from) return to;
        const as = from.replace(/\/$/, "").split("/");
        const bs = to.replace(/\/$/, "").split("/");
        const i2 = (as.length > bs.length ? as : bs).findIndex((_2, i3) => as[i3] !== bs[i3]);
        return i2 < 0 ? "" : Array(as.length - i2).fill("..").concat(bs.slice(i2)).join("/");
      };
      pathDirname = (str) => str.slice(0, str.lastIndexOf("/") + 1);
      replaceSeries = async (str, regex, f2) => {
        const matches = [];
        str.replace(regex, (...args) => (matches.push(args), null));
        const results = [];
        for (const args of matches) results.push(await f2(...args));
        return str.replace(regex, () => results.shift());
      };
      regexEscape = (str) => str.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
      tidy = (obj) => {
        for (const [key, val] of Object.entries(obj))
          if (val == null) delete obj[key];
          else if (Array.isArray(val)) {
            obj[key] = val.filter((x2) => x2).map((x2) => typeof x2 === "object" && !Array.isArray(x2) ? tidy(x2) : x2);
            if (!obj[key].length) delete obj[key];
            else if (obj[key].length === 1) obj[key] = obj[key][0];
          } else if (typeof val === "object") {
            obj[key] = tidy(val);
            if (!Object.keys(val).length) delete obj[key];
          }
        const keys = Object.keys(obj);
        if (keys.length === 1 && keys[0] === "name") return obj[keys[0]];
        return obj;
      };
      getPrefixes = (doc) => {
        const map = new Map(Object.entries(PREFIX));
        const value = doc.documentElement.getAttributeNS(NS.EPUB, "prefix") || doc.documentElement.getAttribute("prefix");
        if (value) for (const [, prefix, url] of value.matchAll(/(.+): +(.+)[ \t\r\n]*/g)) map.set(prefix, url);
        return map;
      };
      getPropertyURL = (value, prefixes) => {
        if (!value) return null;
        const [a2, b2] = value.split(":");
        const prefix = b2 ? a2 : null;
        const reference = b2 ? b2 : a2;
        const baseURL = prefixes.get(prefix);
        return baseURL ? baseURL + reference : null;
      };
      getMetadata = (opf) => {
        const { $: $2 } = childGetter(opf, NS.OPF);
        const $metadata = $2(opf.documentElement, "metadata");
        const els = Object.groupBy($metadata.children, (el) => el.namespaceURI === NS.DC ? "dc" : el.namespaceURI === NS.OPF && el.localName === "meta" ? el.hasAttribute("name") ? "legacyMeta" : "meta" : "");
        const baseLang = $metadata.getAttribute("xml:lang") ?? opf.documentElement.getAttribute("xml:lang") ?? "und";
        const prefixes = getPrefixes(opf);
        const parse2 = (el) => {
          const property = el.getAttribute("property");
          const scheme = el.getAttribute("scheme");
          return {
            property: getPropertyURL(property, prefixes) ?? property,
            scheme: getPropertyURL(scheme, prefixes) ?? scheme,
            lang: el.getAttribute("xml:lang"),
            value: getElementText(el),
            props: getProperties(el),
            // `opf:` attributes from EPUB 2 & EPUB 3.1 (removed in EPUB 3.2)
            attrs: Object.fromEntries(Array.from(el.attributes).filter((attr) => attr.namespaceURI === NS.OPF).map((attr) => [attr.localName, attr.value]))
          };
        };
        const refines = Map.groupBy(els.meta ?? [], (el) => el.getAttribute("refines"));
        const getProperties = (el) => {
          const els2 = refines.get(el ? "#" + el.getAttribute("id") : null);
          if (!els2) return null;
          return Object.groupBy(els2.map(parse2), (x2) => x2.property);
        };
        const dc = Object.fromEntries(Object.entries(Object.groupBy(els.dc, (el) => el.localName)).map(([name, els2]) => [name, els2.map(parse2)]));
        const properties = getProperties() ?? {};
        const legacyMeta = Object.fromEntries(els.legacyMeta?.map((el) => [el.getAttribute("name"), el.getAttribute("content")]) ?? []);
        const one = (x2) => x2?.[0]?.value;
        const prop = (x2, p2) => one(x2?.props?.[p2]);
        const makeLanguageMap = (x2) => {
          if (!x2) return null;
          const alts = x2.props?.["alternate-script"] ?? [];
          const altRep = x2.attrs["alt-rep"];
          if (!alts.length && (!x2.lang || x2.lang === baseLang) && !altRep) return x2.value;
          const map = { [x2.lang ?? baseLang]: x2.value };
          if (altRep) map[x2.attrs["alt-rep-lang"]] = altRep;
          for (const y2 of alts) map[y2.lang] ??= y2.value;
          return map;
        };
        const makeContributor = (x2) => x2 ? {
          name: makeLanguageMap(x2),
          sortAs: makeLanguageMap(x2.props?.["file-as"]?.[0]) ?? x2.attrs["file-as"],
          role: x2.props?.role?.filter((x3) => x3.scheme === PREFIX.marc + "relators")?.map((x3) => x3.value) ?? [x2.attrs.role],
          code: prop(x2, "term") ?? x2.attrs.term,
          scheme: prop(x2, "authority") ?? x2.attrs.authority
        } : null;
        const makeCollection = (x2) => ({
          name: makeLanguageMap(x2),
          // NOTE: webpub requires number but EPUB allows values like "2.2.1"
          position: one(x2.props?.["group-position"])
        });
        const makeAltIdentifier = (x2) => {
          const { value } = x2;
          if (/^urn:/i.test(value)) return value;
          if (/^doi:/i.test(value)) return `urn:${value}`;
          const type = x2.props?.["identifier-type"];
          if (!type) {
            const scheme = x2.attrs.scheme;
            if (!scheme) return value;
            if (/^(doi|isbn|uuid)$/i.test(scheme)) return `urn:${scheme}:${value}`;
            return { scheme, value };
          }
          if (type.scheme === PREFIX.onix + "codelist5") {
            const nid = ONIX5[type.value];
            if (nid) return `urn:${nid}:${value}`;
          }
          return value;
        };
        const belongsTo = Object.groupBy(
          properties["belongs-to-collection"] ?? [],
          (x2) => prop(x2, "collection-type") === "series" ? "series" : "collection"
        );
        const mainTitle = dc.title?.find((x2) => prop(x2, "title-type") === "main") ?? dc.title?.[0];
        const metadata = {
          identifier: getIdentifier(opf),
          title: makeLanguageMap(mainTitle),
          sortAs: makeLanguageMap(mainTitle?.props?.["file-as"]?.[0]) ?? mainTitle?.attrs?.["file-as"] ?? legacyMeta?.["calibre:title_sort"],
          subtitle: dc.title?.find((x2) => prop(x2, "title-type") === "subtitle")?.value,
          language: dc.language?.map((x2) => x2.value),
          description: one(dc.description),
          publisher: dc.publisher?.map(makeContributor),
          published: dc.date?.find((x2) => x2.attrs.event === "publication")?.value ?? one(dc.date),
          modified: one(properties[PREFIX.dcterms + "modified"]) ?? dc.date?.find((x2) => x2.attrs.event === "modification")?.value,
          subject: dc.subject?.map(makeContributor),
          belongsTo: {
            collection: belongsTo.collection?.map(makeCollection),
            series: belongsTo.series?.map(makeCollection) ?? legacyMeta?.["calibre:series"] ? {
              name: legacyMeta?.["calibre:series"],
              position: parseFloat(legacyMeta?.["calibre:series_index"])
            } : null
          },
          altIdentifier: dc.identifier?.map(makeAltIdentifier),
          source: dc.source?.map(makeAltIdentifier),
          // NOTE: not in webpub schema
          rights: one(dc.rights),
          // NOTE: not in webpub schema
          pageBreakSource: one(properties["pageBreakSource"])
          // NOTE: not in webpub schema
        };
        const remapContributor = (defaultKey) => (x2) => {
          const keys = new Set(x2.role?.map((role) => RELATORS[role] ?? defaultKey));
          return [keys.size ? keys : [defaultKey], x2];
        };
        for (const [keys, val] of [].concat(
          dc.creator?.map(makeContributor)?.map(remapContributor("author")) ?? [],
          dc.contributor?.map(makeContributor)?.map(remapContributor("contributor")) ?? []
        ))
          for (const key of keys)
            if (metadata[key]) metadata[key].push(val);
            else metadata[key] = [val];
        tidy(metadata);
        if (metadata.altIdentifier === metadata.identifier)
          delete metadata.altIdentifier;
        const rendition = {};
        const media = {};
        for (const [key, val] of Object.entries(properties)) {
          if (key.startsWith(PREFIX.rendition))
            rendition[camel(key.replace(PREFIX.rendition, ""))] = one(val);
          else if (key.startsWith(PREFIX.media))
            media[camel(key.replace(PREFIX.media, ""))] = one(val);
        }
        if (media.duration) media.duration = parseClock(media.duration);
        return { metadata, rendition, media };
      };
      parseNav = (doc, resolve = (f2) => f2) => {
        const { $: $2, $$, $$$ } = childGetter(doc, NS.XHTML);
        const resolveHref = (href) => href ? decodeURI(resolve(href)) : null;
        const parseLI = (getType) => ($li) => {
          const $a = $2($li, "a") ?? $2($li, "span");
          const $ol = $2($li, "ol");
          const href = resolveHref($a?.getAttribute("href"));
          const label = getElementText($a) || $a?.getAttribute("title");
          const result = { label, href, subitems: parseOL($ol) };
          if (getType) result.type = $a?.getAttributeNS(NS.EPUB, "type")?.split(/\s/);
          return result;
        };
        const parseOL = ($ol, getType) => $ol ? $$($ol, "li").map(parseLI(getType)) : null;
        const parseNav2 = ($nav, getType) => parseOL($2($nav, "ol"), getType);
        const $$nav = $$$(doc, "nav");
        let toc = null, pageList = null, landmarks = null, others = [];
        for (const $nav of $$nav) {
          const type = $nav.getAttributeNS(NS.EPUB, "type")?.split(/\s/) ?? [];
          if (type.includes("toc")) toc ??= parseNav2($nav);
          else if (type.includes("page-list")) pageList ??= parseNav2($nav);
          else if (type.includes("landmarks")) landmarks ??= parseNav2($nav, true);
          else others.push({
            label: getElementText($nav.firstElementChild),
            type,
            list: parseNav2($nav)
          });
        }
        return { toc, pageList, landmarks, others };
      };
      parseNCX = (doc, resolve = (f2) => f2) => {
        const { $: $2, $$ } = childGetter(doc, NS.NCX);
        const resolveHref = (href) => href ? decodeURI(resolve(href)) : null;
        const parseItem = (el) => {
          const $label = $2(el, "navLabel");
          const $content = $2(el, "content");
          const label = getElementText($label);
          const href = resolveHref($content.getAttribute("src"));
          if (el.localName === "navPoint") {
            const els = $$(el, "navPoint");
            return { label, href, subitems: els.length ? els.map(parseItem) : null };
          }
          return { label, href };
        };
        const parseList = (el, itemName) => $$(el, itemName).map(parseItem);
        const getSingle = (container, itemName) => {
          const $container = $2(doc.documentElement, container);
          return $container ? parseList($container, itemName) : null;
        };
        return {
          toc: getSingle("navMap", "navPoint"),
          pageList: getSingle("pageList", "pageTarget"),
          others: $$(doc.documentElement, "navList").map((el) => ({
            label: getElementText($2(el, "navLabel")),
            list: parseList(el, "navTarget")
          }))
        };
      };
      parseClock = (str) => {
        if (!str) return;
        const parts = str.split(":").map((x3) => parseFloat(x3));
        if (parts.length === 3) {
          const [h2, m2, s2] = parts;
          return h2 * 60 * 60 + m2 * 60 + s2;
        }
        if (parts.length === 2) {
          const [m2, s2] = parts;
          return m2 * 60 + s2;
        }
        const [x2, unit] = str.split(/(?=[^\d.])/);
        const n2 = parseFloat(x2);
        const f2 = unit === "h" ? 60 * 60 : unit === "min" ? 60 : unit === "ms" ? 1e-3 : 1;
        return n2 * f2;
      };
      MediaOverlay = class extends EventTarget {
        #entries;
        #lastMediaOverlayItem;
        #sectionIndex;
        #audioIndex;
        #itemIndex;
        #audio;
        #volume = 1;
        #rate = 1;
        #state;
        constructor(book, loadXML) {
          super();
          this.book = book;
          this.loadXML = loadXML;
        }
        async #loadSMIL(item) {
          if (this.#lastMediaOverlayItem === item) return;
          const doc = await this.loadXML(item.href);
          const resolve = (href) => href ? resolveURL(href, item.href) : null;
          const { $: $2, $$$ } = childGetter(doc, NS.SMIL);
          this.#audioIndex = -1;
          this.#itemIndex = -1;
          this.#entries = $$$(doc, "par").reduce((arr, $par) => {
            const text = resolve($2($par, "text")?.getAttribute("src"));
            const $audio = $2($par, "audio");
            if (!text || !$audio) return arr;
            const src = resolve($audio.getAttribute("src"));
            const begin = parseClock($audio.getAttribute("clipBegin"));
            const end = parseClock($audio.getAttribute("clipEnd"));
            const last = arr.at(-1);
            if (last?.src === src) last.items.push({ text, begin, end });
            else arr.push({ src, items: [{ text, begin, end }] });
            return arr;
          }, []);
          this.#lastMediaOverlayItem = item;
        }
        get #activeAudio() {
          return this.#entries[this.#audioIndex];
        }
        get #activeItem() {
          return this.#activeAudio?.items?.[this.#itemIndex];
        }
        #error(e2) {
          console.error(e2);
          this.dispatchEvent(new CustomEvent("error", { detail: e2 }));
        }
        #highlight() {
          this.dispatchEvent(new CustomEvent("highlight", { detail: this.#activeItem }));
        }
        #unhighlight() {
          this.dispatchEvent(new CustomEvent("unhighlight", { detail: this.#activeItem }));
        }
        async #play(audioIndex, itemIndex) {
          this.#stop();
          this.#audioIndex = audioIndex;
          this.#itemIndex = itemIndex;
          const src = this.#activeAudio?.src;
          if (!src || !this.#activeItem) return this.start(this.#sectionIndex + 1);
          const url = URL.createObjectURL(await this.book.loadBlob(src));
          const audio = new Audio(url);
          this.#audio = audio;
          audio.volume = this.#volume;
          audio.playbackRate = this.#rate;
          audio.addEventListener("timeupdate", () => {
            if (audio.paused) return;
            const t2 = audio.currentTime;
            const { items } = this.#activeAudio;
            if (t2 > this.#activeItem?.end) {
              this.#unhighlight();
              if (this.#itemIndex === items.length - 1) {
                this.#play(this.#audioIndex + 1, 0).catch((e2) => this.#error(e2));
                return;
              }
            }
            const oldIndex = this.#itemIndex;
            while (items[this.#itemIndex + 1]?.begin <= t2) this.#itemIndex++;
            if (this.#itemIndex !== oldIndex) this.#highlight();
          });
          audio.addEventListener("error", () => this.#error(new Error(`Failed to load ${src}`)));
          audio.addEventListener("playing", () => this.#highlight());
          audio.addEventListener("ended", () => {
            this.#unhighlight();
            URL.revokeObjectURL(url);
            this.#audio = null;
            this.#play(audioIndex + 1, 0).catch((e2) => this.#error(e2));
          });
          if (this.#state === "paused") {
            this.#highlight();
            audio.currentTime = this.#activeItem.begin ?? 0;
          } else audio.addEventListener("canplaythrough", () => {
            audio.currentTime = this.#activeItem.begin ?? 0;
            this.#state = "playing";
            audio.play().catch((e2) => this.#error(e2));
          }, { once: true });
        }
        async start(sectionIndex, filter3 = () => true) {
          this.#audio?.pause();
          const section = this.book.sections[sectionIndex];
          const href = section?.id;
          if (!href) return;
          const { mediaOverlay } = section;
          if (!mediaOverlay) return this.start(sectionIndex + 1);
          this.#sectionIndex = sectionIndex;
          await this.#loadSMIL(mediaOverlay);
          for (let i2 = 0; i2 < this.#entries.length; i2++) {
            const { items } = this.#entries[i2];
            for (let j2 = 0; j2 < items.length; j2++) {
              if (items[j2].text.split("#")[0] === href && filter3(items[j2], j2, items))
                return this.#play(i2, j2).catch((e2) => this.#error(e2));
            }
          }
        }
        pause() {
          this.#state = "paused";
          this.#audio?.pause();
        }
        resume() {
          this.#state = "playing";
          this.#audio?.play().catch((e2) => this.#error(e2));
        }
        #stop() {
          if (this.#audio) {
            this.#audio.pause();
            URL.revokeObjectURL(this.#audio.src);
            this.#audio = null;
            this.#unhighlight();
          }
        }
        stop() {
          this.#state = "stopped";
          this.#stop();
        }
        prev() {
          if (this.#itemIndex > 0) this.#play(this.#audioIndex, this.#itemIndex - 1);
          else if (this.#audioIndex > 0) this.#play(
            this.#audioIndex - 1,
            this.#entries[this.#audioIndex - 1].items.length - 1
          );
          else if (this.#sectionIndex > 0)
            this.start(this.#sectionIndex - 1, (_2, i2, items) => i2 === items.length - 1);
        }
        next() {
          this.#play(this.#audioIndex, this.#itemIndex + 1);
        }
        setVolume(volume) {
          this.#volume = volume;
          if (this.#audio) this.#audio.volume = volume;
        }
        setRate(rate) {
          this.#rate = rate;
          if (this.#audio) this.#audio.playbackRate = rate;
        }
      };
      isUUID = /([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})/;
      getUUID = (opf) => {
        for (const el of opf.getElementsByTagNameNS(NS.DC, "identifier")) {
          const [id] = getElementText(el).split(":").slice(-1);
          if (isUUID.test(id)) return id;
        }
        return "";
      };
      getIdentifier = (opf) => getElementText(
        opf.getElementById(opf.documentElement.getAttribute("unique-identifier")) ?? opf.getElementsByTagNameNS(NS.DC, "identifier")[0]
      );
      deobfuscate = async (key, length, blob) => {
        const array = new Uint8Array(await blob.slice(0, length).arrayBuffer());
        length = Math.min(length, array.length);
        for (var i2 = 0; i2 < length; i2++) array[i2] = array[i2] ^ key[i2 % key.length];
        return new Blob([array, blob.slice(length)], { type: blob.type });
      };
      WebCryptoSHA1 = async (str) => {
        const data = new TextEncoder().encode(str);
        const buffer = await globalThis.crypto.subtle.digest("SHA-1", data);
        return new Uint8Array(buffer);
      };
      deobfuscators = (sha1 = WebCryptoSHA1) => ({
        "http://www.idpf.org/2008/embedding": {
          key: (opf) => sha1(getIdentifier(opf).replaceAll(/[\u0020\u0009\u000d\u000a]/g, "")),
          decode: (key, blob) => deobfuscate(key, 1040, blob)
        },
        "http://ns.adobe.com/pdf/enc#RC": {
          key: (opf) => {
            const uuid = getUUID(opf).replaceAll("-", "");
            return Uint8Array.from({ length: 16 }, (_2, i2) => parseInt(uuid.slice(i2 * 2, i2 * 2 + 2), 16));
          },
          decode: (key, blob) => deobfuscate(key, 1024, blob)
        }
      });
      Encryption = class {
        #uris = /* @__PURE__ */ new Map();
        #decoders = /* @__PURE__ */ new Map();
        #algorithms;
        constructor(algorithms) {
          this.#algorithms = algorithms;
        }
        async init(encryption, opf) {
          if (!encryption) return;
          const data = Array.from(
            encryption.getElementsByTagNameNS(NS.ENC, "EncryptedData"),
            (el) => ({
              algorithm: el.getElementsByTagNameNS(NS.ENC, "EncryptionMethod")[0]?.getAttribute("Algorithm"),
              uri: el.getElementsByTagNameNS(NS.ENC, "CipherReference")[0]?.getAttribute("URI")
            })
          );
          for (const { algorithm, uri } of data) {
            if (!this.#decoders.has(algorithm)) {
              const algo = this.#algorithms[algorithm];
              if (!algo) {
                console.warn("Unknown encryption algorithm");
                continue;
              }
              const key = await algo.key(opf);
              this.#decoders.set(algorithm, (blob) => algo.decode(key, blob));
            }
            this.#uris.set(uri, algorithm);
          }
        }
        getDecoder(uri) {
          return this.#decoders.get(this.#uris.get(uri)) ?? ((x2) => x2);
        }
      };
      Resources = class {
        constructor({ opf, resolveHref }) {
          this.opf = opf;
          const { $: $2, $$, $$$ } = childGetter(opf, NS.OPF);
          const $manifest = $2(opf.documentElement, "manifest");
          const $spine = $2(opf.documentElement, "spine");
          const $$itemref = $$($spine, "itemref");
          this.manifest = $$($manifest, "item").map(getAttributes("href", "id", "media-type", "properties", "media-overlay")).map((item) => {
            item.href = resolveHref(item.href);
            item.properties = item.properties?.split(/\s/);
            return item;
          });
          this.manifestById = new Map(this.manifest.map((item) => [item.id, item]));
          this.spine = $$itemref.map(getAttributes("idref", "id", "linear", "properties")).map((item) => (item.properties = item.properties?.split(/\s/), item));
          this.pageProgressionDirection = $spine.getAttribute("page-progression-direction");
          this.navPath = this.getItemByProperty("nav")?.href;
          this.ncxPath = (this.getItemByID($spine.getAttribute("toc")) ?? this.manifest.find((item) => item.mediaType === MIME.NCX))?.href;
          const $guide = $2(opf.documentElement, "guide");
          if ($guide) this.guide = $$($guide, "reference").map(getAttributes("type", "title", "href")).map(({ type, title, href }) => ({
            label: title,
            type: type.split(/\s/),
            href: resolveHref(href)
          }));
          this.cover = this.getItemByProperty("cover-image") ?? this.getItemByID($$$(opf, "meta").find(filterAttribute("name", "cover"))?.getAttribute("content")) ?? this.getItemByHref(this.guide?.find((ref) => ref.type.includes("cover"))?.href);
          this.cfis = fromElements($$itemref);
        }
        getItemByID(id) {
          return this.manifestById.get(id);
        }
        getItemByHref(href) {
          return this.manifest.find((item) => item.href === href);
        }
        getItemByProperty(prop) {
          return this.manifest.find((item) => item.properties?.includes(prop));
        }
        resolveCFI(cfi) {
          const parts = parse(cfi);
          const top = (parts.parent ?? parts).shift();
          let $itemref = toElement(this.opf, top);
          if ($itemref && $itemref.nodeName !== "idref") {
            top.at(-1).id = null;
            $itemref = toElement(this.opf, top);
          }
          const idref = $itemref?.getAttribute("idref");
          const index = this.spine.findIndex((item) => item.idref === idref);
          const anchor = (doc) => toRange(doc, parts);
          return { index, anchor };
        }
      };
      Loader = class {
        #cache = /* @__PURE__ */ new Map();
        #children = /* @__PURE__ */ new Map();
        #refCount = /* @__PURE__ */ new Map();
        eventTarget = new EventTarget();
        constructor({ loadText, loadBlob, resources }) {
          this.loadText = loadText;
          this.loadBlob = loadBlob;
          this.manifest = resources.manifest;
          this.assets = resources.manifest;
        }
        async createURL(href, data, type, parent) {
          if (!data) return "";
          const detail = { data, type };
          Object.defineProperty(detail, "name", { value: href });
          const event = new CustomEvent("data", { detail });
          this.eventTarget.dispatchEvent(event);
          const newData = await event.detail.data;
          const newType = await event.detail.type;
          const url = URL.createObjectURL(new Blob([newData], { type: newType }));
          this.#cache.set(href, url);
          this.#refCount.set(href, 1);
          if (parent) {
            const childList = this.#children.get(parent);
            if (childList) childList.push(href);
            else this.#children.set(parent, [href]);
          }
          return url;
        }
        ref(href, parent) {
          const childList = this.#children.get(parent);
          if (!childList?.includes(href)) {
            this.#refCount.set(href, this.#refCount.get(href) + 1);
            if (childList) childList.push(href);
            else this.#children.set(parent, [href]);
          }
          return this.#cache.get(href);
        }
        unref(href) {
          if (!this.#refCount.has(href)) return;
          const count = this.#refCount.get(href) - 1;
          if (count < 1) {
            URL.revokeObjectURL(this.#cache.get(href));
            this.#cache.delete(href);
            this.#refCount.delete(href);
            const childList = this.#children.get(href);
            if (childList) while (childList.length) this.unref(childList.pop());
            this.#children.delete(href);
          } else this.#refCount.set(href, count);
        }
        // load manifest item, recursively loading all resources as needed
        async loadItem(item, parents = []) {
          if (!item) return null;
          const { href, mediaType } = item;
          const isScript = MIME.JS.test(item.mediaType);
          const detail = { type: mediaType, isScript, allow: true };
          const event = new CustomEvent("load", { detail });
          this.eventTarget.dispatchEvent(event);
          const allow = await event.detail.allow;
          if (!allow) return null;
          const parent = parents.at(-1);
          if (this.#cache.has(href)) return this.ref(href, parent);
          const shouldReplace = (isScript || [MIME.XHTML, MIME.HTML, MIME.CSS, MIME.SVG].includes(mediaType)) && parents.every((p2) => p2 !== href);
          if (shouldReplace) return this.loadReplaced(item, parents);
          const tryLoadBlob = Promise.resolve().then(() => this.loadBlob(href));
          return this.createURL(href, tryLoadBlob, mediaType, parent);
        }
        async loadHref(href, base, parents = []) {
          if (isExternal(href)) return href;
          const path = resolveURL(href, base);
          const item = this.manifest.find((item2) => item2.href === path);
          if (!item) return href;
          return this.loadItem(item, parents.concat(base));
        }
        async loadReplaced(item, parents = []) {
          const { href, mediaType } = item;
          const parent = parents.at(-1);
          let str = "";
          try {
            str = await this.loadText(href);
          } catch (e2) {
            return this.createURL(href, Promise.reject(e2), mediaType, parent);
          }
          if (!str) return null;
          if ([MIME.XHTML, MIME.HTML, MIME.SVG].includes(mediaType)) {
            let doc = new DOMParser().parseFromString(str, mediaType);
            if (mediaType === MIME.XHTML && (doc.querySelector("parsererror") || !doc.documentElement?.namespaceURI)) {
              console.warn(doc.querySelector("parsererror")?.innerText ?? "Invalid XHTML");
              item.mediaType = MIME.HTML;
              doc = new DOMParser().parseFromString(str, item.mediaType);
            }
            if ([MIME.XHTML, MIME.SVG].includes(item.mediaType)) {
              let child = doc.firstChild;
              while (child instanceof ProcessingInstruction) {
                if (child.data) {
                  const replacedData = await replaceSeries(
                    child.data,
                    /(?:^|\s*)(href\s*=\s*['"])([^'"]*)(['"])/i,
                    (_2, p1, p2, p3) => this.loadHref(p2, href, parents).then((p22) => `${p1}${p22}${p3}`)
                  );
                  child.replaceWith(doc.createProcessingInstruction(
                    child.target,
                    replacedData
                  ));
                }
                child = child.nextSibling;
              }
            }
            const replace = async (el, attr) => el.setAttribute(
              attr,
              await this.loadHref(el.getAttribute(attr), href, parents)
            );
            for (const el of doc.querySelectorAll("link[href]")) await replace(el, "href");
            for (const el of doc.querySelectorAll("[src]")) await replace(el, "src");
            for (const el of doc.querySelectorAll("[poster]")) await replace(el, "poster");
            for (const el of doc.querySelectorAll("object[data]")) await replace(el, "data");
            for (const el of doc.querySelectorAll("[*|href]:not([href])"))
              el.setAttributeNS(NS.XLINK, "href", await this.loadHref(
                el.getAttributeNS(NS.XLINK, "href"),
                href,
                parents
              ));
            for (const el of doc.querySelectorAll("[srcset]"))
              el.setAttribute("srcset", await replaceSeries(
                el.getAttribute("srcset"),
                /(\s*)(.+?)\s*((?:\s[\d.]+[wx])+\s*(?:,|$)|,\s+|$)/g,
                (_2, p1, p2, p3) => this.loadHref(p2, href, parents).then((p22) => `${p1}${p22}${p3}`)
              ));
            for (const el of doc.querySelectorAll("style"))
              if (el.textContent) el.textContent = await this.replaceCSS(el.textContent, href, parents);
            for (const el of doc.querySelectorAll("[style]"))
              el.setAttribute(
                "style",
                await this.replaceCSS(el.getAttribute("style"), href, parents)
              );
            const result2 = new XMLSerializer().serializeToString(doc);
            return this.createURL(href, result2, item.mediaType, parent);
          }
          const result = mediaType === MIME.CSS ? await this.replaceCSS(str, href, parents) : await this.replaceString(str, href, parents);
          return this.createURL(href, result, mediaType, parent);
        }
        async replaceCSS(str, href, parents = []) {
          const replacedUrls = await replaceSeries(
            str,
            /url\(\s*["']?([^'"\n]*?)\s*["']?\s*\)/gi,
            (_2, url) => this.loadHref(url, href, parents).then((url2) => `url("${url2}")`)
          );
          return replaceSeries(
            replacedUrls,
            /@import\s*["']([^"'\n]*?)["']/gi,
            (_2, url) => this.loadHref(url, href, parents).then((url2) => `@import "${url2}"`)
          );
        }
        // find & replace all possible relative paths for all assets without parsing
        replaceString(str, href, parents = []) {
          const assetMap = /* @__PURE__ */ new Map();
          const urls = this.assets.map((asset) => {
            if (asset.href === href) return;
            const relative = pathRelative(pathDirname(href), asset.href);
            const relativeEnc = encodeURI(relative);
            const rootRelative = "/" + asset.href;
            const rootRelativeEnc = encodeURI(rootRelative);
            const set = /* @__PURE__ */ new Set([relative, relativeEnc, rootRelative, rootRelativeEnc]);
            for (const url of set) assetMap.set(url, asset);
            return Array.from(set);
          }).flat().filter((x2) => x2);
          if (!urls.length) return str;
          const regex = new RegExp(urls.map(regexEscape).join("|"), "g");
          return replaceSeries(str, regex, async (match) => this.loadItem(
            assetMap.get(match.replace(/^\//, "")),
            parents.concat(href)
          ));
        }
        unloadItem(item) {
          this.unref(item?.href);
        }
        destroy() {
          for (const url of this.#cache.values()) URL.revokeObjectURL(url);
        }
      };
      getHTMLFragment = (doc, id) => doc.getElementById(id) ?? doc.querySelector(`[name="${CSS.escape(id)}"]`);
      getPageSpread = (properties) => {
        for (const p2 of properties) {
          if (p2 === "page-spread-left" || p2 === "rendition:page-spread-left")
            return "left";
          if (p2 === "page-spread-right" || p2 === "rendition:page-spread-right")
            return "right";
          if (p2 === "rendition:page-spread-center") return "center";
        }
      };
      getDisplayOptions = (doc) => {
        if (!doc) return null;
        return {
          fixedLayout: getElementText(doc.querySelector('option[name="fixed-layout"]')),
          openToSpread: getElementText(doc.querySelector('option[name="open-to-spread"]'))
        };
      };
      EPUB = class {
        parser = new DOMParser();
        #loader;
        #encryption;
        constructor({ loadText, loadBlob, getSize, sha1 }) {
          this.loadText = loadText;
          this.loadBlob = loadBlob;
          this.getSize = getSize;
          this.#encryption = new Encryption(deobfuscators(sha1));
        }
        async #loadXML(uri) {
          const str = await this.loadText(uri);
          if (!str) return null;
          const doc = this.parser.parseFromString(str, MIME.XML);
          if (doc.querySelector("parsererror"))
            throw new Error(`XML parsing error: ${uri}
${doc.querySelector("parsererror").innerText}`);
          return doc;
        }
        async init() {
          const $container = await this.#loadXML("META-INF/container.xml");
          if (!$container) throw new Error("Failed to load container file");
          const opfs = Array.from(
            $container.getElementsByTagNameNS(NS.CONTAINER, "rootfile"),
            getAttributes("full-path", "media-type")
          ).filter((file) => file.mediaType === "application/oebps-package+xml");
          if (!opfs.length) throw new Error("No package document defined in container");
          const opfPath = opfs[0].fullPath;
          const opf = await this.#loadXML(opfPath);
          if (!opf) throw new Error("Failed to load package document");
          const $encryption = await this.#loadXML("META-INF/encryption.xml");
          await this.#encryption.init($encryption, opf);
          this.resources = new Resources({
            opf,
            resolveHref: (url) => resolveURL(url, opfPath)
          });
          this.#loader = new Loader({
            loadText: this.loadText,
            loadBlob: (uri) => Promise.resolve(this.loadBlob(uri)).then(this.#encryption.getDecoder(uri)),
            resources: this.resources
          });
          this.transformTarget = this.#loader.eventTarget;
          this.sections = this.resources.spine.map((spineItem, index) => {
            const { idref, linear, properties = [] } = spineItem;
            const item = this.resources.getItemByID(idref);
            if (!item) {
              console.warn(`Could not find item with ID "${idref}" in manifest`);
              return null;
            }
            return {
              id: item.href,
              load: () => this.#loader.loadItem(item),
              unload: () => this.#loader.unloadItem(item),
              createDocument: () => this.loadDocument(item),
              size: this.getSize(item.href),
              cfi: this.resources.cfis[index],
              linear,
              pageSpread: getPageSpread(properties),
              resolveHref: (href) => resolveURL(href, item.href),
              mediaOverlay: item.mediaOverlay ? this.resources.getItemByID(item.mediaOverlay) : null
            };
          }).filter((s2) => s2);
          const { navPath, ncxPath } = this.resources;
          if (navPath) try {
            const resolve = (url) => resolveURL(url, navPath);
            const nav = parseNav(await this.#loadXML(navPath), resolve);
            this.toc = nav.toc;
            this.pageList = nav.pageList;
            this.landmarks = nav.landmarks;
          } catch (e2) {
            console.warn(e2);
          }
          if (!this.toc && ncxPath) try {
            const resolve = (url) => resolveURL(url, ncxPath);
            const ncx = parseNCX(await this.#loadXML(ncxPath), resolve);
            this.toc = ncx.toc;
            this.pageList = ncx.pageList;
          } catch (e2) {
            console.warn(e2);
          }
          this.landmarks ??= this.resources.guide;
          const { metadata, rendition, media } = getMetadata(opf);
          this.metadata = metadata;
          this.rendition = rendition;
          this.media = media;
          this.dir = this.resources.pageProgressionDirection;
          const displayOptions = getDisplayOptions(
            await this.#loadXML("META-INF/com.apple.ibooks.display-options.xml") ?? await this.#loadXML("META-INF/com.kobobooks.display-options.xml")
          );
          if (displayOptions) {
            if (displayOptions.fixedLayout === "true")
              this.rendition.layout ??= "pre-paginated";
            if (displayOptions.openToSpread === "false") this.sections.find((section) => section.linear !== "no").pageSpread ??= this.dir === "rtl" ? "left" : "right";
          }
          return this;
        }
        async loadDocument(item) {
          const str = await this.loadText(item.href);
          return this.parser.parseFromString(str, item.mediaType);
        }
        getMediaOverlay() {
          return new MediaOverlay(this, this.#loadXML.bind(this));
        }
        resolveCFI(cfi) {
          return this.resources.resolveCFI(cfi);
        }
        resolveHref(href) {
          const [path, hash] = href.split("#");
          const item = this.resources.getItemByHref(decodeURI(path));
          if (!item) return null;
          const index = this.resources.spine.findIndex(({ idref }) => idref === item.id);
          const anchor = hash ? (doc) => getHTMLFragment(doc, hash) : () => 0;
          return { index, anchor };
        }
        splitTOCHref(href) {
          return href?.split("#") ?? [];
        }
        getTOCFragment(doc, id) {
          return doc.getElementById(id) ?? doc.querySelector(`[name="${CSS.escape(id)}"]`);
        }
        isExternal(uri) {
          return isExternal(uri);
        }
        async getCover() {
          const cover = this.resources?.cover;
          return cover?.href ? new Blob([await this.loadBlob(cover.href)], { type: cover.mediaType }) : null;
        }
        async getCalibreBookmarks() {
          const txt = await this.loadText("META-INF/calibre_bookmarks.txt");
          const magic = "encoding=json+base64:";
          if (txt?.startsWith(magic)) {
            const json = atob(txt.slice(magic.length));
            return JSON.parse(json);
          }
        }
        destroy() {
          this.#loader?.destroy();
        }
      };
    }
  });

  // vazio.js
  var vazio_exports = {};
  __export(vazio_exports, {
    MOBI: () => MOBI,
    TTS: () => TTS,
    default: () => vazio_default,
    isMOBI: () => isMOBI,
    makeComicBook: () => makeComicBook,
    makeFB2: () => makeFB2,
    makePDF: () => makePDF,
    unzlibSync: () => unzlibSync
  });
  var vazio_default, makePDF, isMOBI, MOBI, makeFB2, makeComicBook, TTS, unzlibSync;
  var init_vazio = __esm({
    "vazio.js"() {
      vazio_default = null;
      makePDF = null;
      isMOBI = () => false;
      MOBI = null;
      makeFB2 = null;
      makeComicBook = null;
      TTS = null;
      unzlibSync = null;
    }
  });

  // ../fol/fixed-layout.js
  var fixed_layout_exports = {};
  __export(fixed_layout_exports, {
    FixedLayout: () => FixedLayout
  });
  var parseViewport, getViewport, FixedLayout;
  var init_fixed_layout = __esm({
    "../fol/fixed-layout.js"() {
      parseViewport = (str) => str?.split(/[,;\s]/)?.filter((x2) => x2)?.map((x2) => x2.split("=").map((x3) => x3.trim()));
      getViewport = (doc, viewport) => {
        if (doc.documentElement.localName === "svg") {
          const [, , width, height] = doc.documentElement.getAttribute("viewBox")?.split(/\s/) ?? [];
          return { width, height };
        }
        const meta = parseViewport(doc.querySelector('meta[name="viewport"]')?.getAttribute("content"));
        if (meta) return Object.fromEntries(meta);
        if (typeof viewport === "string") return parseViewport(viewport);
        if (viewport?.width && viewport.height) return viewport;
        const img = doc.querySelector("img");
        if (img) return { width: img.naturalWidth, height: img.naturalHeight };
        console.warn(new Error("Missing viewport properties"));
        return { width: 1e3, height: 2e3 };
      };
      FixedLayout = class extends HTMLElement {
        static observedAttributes = ["zoom"];
        #root = this.attachShadow({ mode: "closed" });
        #observer = new ResizeObserver(() => this.#render());
        #spreads;
        #index = -1;
        defaultViewport;
        spread;
        #portrait = false;
        #left;
        #right;
        #center;
        #side;
        #zoom;
        constructor() {
          super();
          const sheet = new CSSStyleSheet();
          this.#root.adoptedStyleSheets = [sheet];
          sheet.replaceSync(`:host {
            width: 100%;
            height: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            overflow: auto;
        }`);
          this.#observer.observe(this);
        }
        attributeChangedCallback(name, _2, value) {
          switch (name) {
            case "zoom":
              this.#zoom = value !== "fit-width" && value !== "fit-page" ? parseFloat(value) : value;
              this.#render();
              break;
          }
        }
        async #createFrame({ index, src: srcOption }) {
          const srcOptionIsString = typeof srcOption === "string";
          const src = srcOptionIsString ? srcOption : srcOption?.src;
          const onZoom = srcOptionIsString ? null : srcOption?.onZoom;
          const element = document.createElement("div");
          element.setAttribute("dir", "ltr");
          const iframe = document.createElement("iframe");
          element.append(iframe);
          Object.assign(iframe.style, {
            border: "0",
            display: "none",
            overflow: "hidden"
          });
          iframe.setAttribute("sandbox", "allow-same-origin allow-scripts");
          iframe.setAttribute("scrolling", "no");
          iframe.setAttribute("part", "filter");
          this.#root.append(element);
          if (!src) return { blank: true, element, iframe };
          return new Promise((resolve) => {
            iframe.addEventListener("load", () => {
              const doc = iframe.contentDocument;
              this.dispatchEvent(new CustomEvent("load", { detail: { doc, index } }));
              const { width, height } = getViewport(doc, this.defaultViewport);
              resolve({
                element,
                iframe,
                width: parseFloat(width),
                height: parseFloat(height),
                onZoom
              });
            }, { once: true });
            iframe.src = src;
          });
        }
        #render(side = this.#side) {
          if (!side) return;
          const left = this.#left ?? {};
          const right = this.#center ?? this.#right ?? {};
          const target = side === "left" ? left : right;
          const { width, height } = this.getBoundingClientRect();
          const portrait = this.spread !== "both" && this.spread !== "portrait" && height > width;
          this.#portrait = portrait;
          const blankWidth = left.width ?? right.width ?? 0;
          const blankHeight = left.height ?? right.height ?? 0;
          const scale = typeof this.#zoom === "number" && !isNaN(this.#zoom) ? this.#zoom : (this.#zoom === "fit-width" ? portrait || this.#center ? width / (target.width ?? blankWidth) : width / ((left.width ?? blankWidth) + (right.width ?? blankWidth)) : portrait || this.#center ? Math.min(
            width / (target.width ?? blankWidth),
            height / (target.height ?? blankHeight)
          ) : Math.min(
            width / ((left.width ?? blankWidth) + (right.width ?? blankWidth)),
            height / Math.max(
              left.height ?? blankHeight,
              right.height ?? blankHeight
            )
          )) || 1;
          const transform = (frame) => {
            let { element, iframe, width: width2, height: height2, blank, onZoom } = frame;
            if (!iframe) return;
            if (onZoom) onZoom({ doc: frame.iframe.contentDocument, scale });
            const iframeScale = onZoom ? scale : 1;
            Object.assign(iframe.style, {
              width: `${width2 * iframeScale}px`,
              height: `${height2 * iframeScale}px`,
              transform: onZoom ? "none" : `scale(${scale})`,
              transformOrigin: "top left",
              display: blank ? "none" : "block"
            });
            Object.assign(element.style, {
              width: `${(width2 ?? blankWidth) * scale}px`,
              height: `${(height2 ?? blankHeight) * scale}px`,
              overflow: "hidden",
              display: "block",
              flexShrink: "0",
              marginBlock: "auto"
            });
            if (portrait && frame !== target) {
              element.style.display = "none";
            }
          };
          if (this.#center) {
            transform(this.#center);
          } else {
            transform(left);
            transform(right);
          }
        }
        async #showSpread({ left, right, center, side }) {
          this.#root.replaceChildren();
          this.#left = null;
          this.#right = null;
          this.#center = null;
          if (center) {
            this.#center = await this.#createFrame(center);
            this.#side = "center";
            this.#render();
          } else {
            this.#left = await this.#createFrame(left);
            this.#right = await this.#createFrame(right);
            this.#side = this.#left.blank ? "right" : this.#right.blank ? "left" : side;
            this.#render();
          }
        }
        #goLeft() {
          if (this.#center || this.#left?.blank) return;
          if (this.#portrait && this.#left?.element?.style?.display === "none") {
            this.#side = "left";
            this.#render();
            this.#reportLocation("page");
            return true;
          }
        }
        #goRight() {
          if (this.#center || this.#right?.blank) return;
          if (this.#portrait && this.#right?.element?.style?.display === "none") {
            this.#side = "right";
            this.#render();
            this.#reportLocation("page");
            return true;
          }
        }
        open(book) {
          this.book = book;
          const { rendition } = book;
          this.spread = rendition?.spread;
          this.defaultViewport = rendition?.viewport;
          const rtl = book.dir === "rtl";
          const ltr = !rtl;
          this.rtl = rtl;
          if (rendition?.spread === "none")
            this.#spreads = book.sections.map((section) => ({ center: section }));
          else this.#spreads = book.sections.reduce((arr, section, i2) => {
            const last = arr[arr.length - 1];
            const { pageSpread } = section;
            const newSpread = () => {
              const spread = {};
              arr.push(spread);
              return spread;
            };
            if (pageSpread === "center") {
              const spread = last.left || last.right ? newSpread() : last;
              spread.center = section;
            } else if (pageSpread === "left") {
              const spread = last.center || last.left || ltr && i2 ? newSpread() : last;
              spread.left = section;
            } else if (pageSpread === "right") {
              const spread = last.center || last.right || rtl && i2 ? newSpread() : last;
              spread.right = section;
            } else if (ltr) {
              if (last.center || last.right) newSpread().left = section;
              else if (last.left || !i2) last.right = section;
              else last.left = section;
            } else {
              if (last.center || last.left) newSpread().right = section;
              else if (last.right || !i2) last.left = section;
              else last.right = section;
            }
            return arr;
          }, [{}]);
        }
        get index() {
          const spread = this.#spreads[this.#index];
          const section = spread?.center ?? (this.#side === "left" ? spread.left ?? spread.right : spread.right ?? spread.left);
          return this.book.sections.indexOf(section);
        }
        #reportLocation(reason) {
          this.dispatchEvent(new CustomEvent("relocate", { detail: { reason, range: null, index: this.index, fraction: 0, size: 1 } }));
        }
        getSpreadOf(section) {
          const spreads = this.#spreads;
          for (let index = 0; index < spreads.length; index++) {
            const { left, right, center } = spreads[index];
            if (left === section) return { index, side: "left" };
            if (right === section) return { index, side: "right" };
            if (center === section) return { index, side: "center" };
          }
        }
        async goToSpread(index, side, reason) {
          if (index < 0 || index > this.#spreads.length - 1) return;
          if (index === this.#index) {
            this.#render(side);
            return;
          }
          this.#index = index;
          const spread = this.#spreads[index];
          if (spread.center) {
            const index2 = this.book.sections.indexOf(spread.center);
            const src = await spread.center?.load?.();
            await this.#showSpread({ center: { index: index2, src } });
          } else {
            const indexL = this.book.sections.indexOf(spread.left);
            const indexR = this.book.sections.indexOf(spread.right);
            const srcL = await spread.left?.load?.();
            const srcR = await spread.right?.load?.();
            const left = { index: indexL, src: srcL };
            const right = { index: indexR, src: srcR };
            await this.#showSpread({ left, right, side });
          }
          this.#reportLocation(reason);
        }
        async select(target) {
          await this.goTo(target);
        }
        async goTo(target) {
          const { book } = this;
          const resolved = await target;
          const section = book.sections[resolved.index];
          if (!section) return;
          const { index, side } = this.getSpreadOf(section);
          await this.goToSpread(index, side);
        }
        async next() {
          const s2 = this.rtl ? this.#goLeft() : this.#goRight();
          if (!s2) return this.goToSpread(this.#index + 1, this.rtl ? "right" : "left", "page");
        }
        async prev() {
          const s2 = this.rtl ? this.#goRight() : this.#goLeft();
          if (!s2) return this.goToSpread(this.#index - 1, this.rtl ? "left" : "right", "page");
        }
        getContents() {
          return Array.from(this.#root.querySelectorAll("iframe"), (frame) => ({
            doc: frame.contentDocument
            // TODO: index, overlayer
          }));
        }
        destroy() {
          this.#observer.unobserve(this);
        }
      };
      customElements.define("foliate-fxl", FixedLayout);
    }
  });

  // ../fol/paginator.js
  var paginator_exports = {};
  __export(paginator_exports, {
    Paginator: () => Paginator
  });
  var wait, debounce, lerp, easeOutQuad, animate, uncollapse, makeRange, bisectNode, SHOW_ELEMENT, SHOW_TEXT, SHOW_CDATA_SECTION, FILTER_ACCEPT, FILTER_REJECT, FILTER_SKIP, filter2, getBoundingClientRect, getVisibleRange, selectionIsBackward, setSelectionTo, getDirection, getBackground, makeMarginals, setStylesImportant, View, Paginator;
  var init_paginator = __esm({
    "../fol/paginator.js"() {
      wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      debounce = (f2, wait2, immediate) => {
        let timeout;
        return (...args) => {
          const later = () => {
            timeout = null;
            if (!immediate) f2(...args);
          };
          const callNow = immediate && !timeout;
          if (timeout) clearTimeout(timeout);
          timeout = setTimeout(later, wait2);
          if (callNow) f2(...args);
        };
      };
      lerp = (min, max, x2) => x2 * (max - min) + min;
      easeOutQuad = (x2) => 1 - (1 - x2) * (1 - x2);
      animate = (a2, b2, duration, ease, render) => new Promise((resolve) => {
        let start;
        const step = (now) => {
          if (document.hidden) {
            render(lerp(a2, b2, 1));
            return resolve();
          }
          start ??= now;
          const fraction = Math.min(1, (now - start) / duration);
          render(lerp(a2, b2, ease(fraction)));
          if (fraction < 1) requestAnimationFrame(step);
          else resolve();
        };
        if (document.hidden) {
          render(lerp(a2, b2, 1));
          return resolve();
        }
        requestAnimationFrame(step);
      });
      uncollapse = (range) => {
        if (!range?.collapsed) return range;
        const { endOffset, endContainer } = range;
        if (endContainer.nodeType === 1) {
          const node = endContainer.childNodes[endOffset];
          if (node?.nodeType === 1) return node;
          return endContainer;
        }
        if (endOffset + 1 < endContainer.length) range.setEnd(endContainer, endOffset + 1);
        else if (endOffset > 1) range.setStart(endContainer, endOffset - 1);
        else return endContainer.parentNode;
        return range;
      };
      makeRange = (doc, node, start, end = start) => {
        const range = doc.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        return range;
      };
      bisectNode = (doc, node, cb, start = 0, end = node.nodeValue.length) => {
        if (end - start === 1) {
          const result2 = cb(makeRange(doc, node, start), makeRange(doc, node, end));
          return result2 < 0 ? start : end;
        }
        const mid = Math.floor(start + (end - start) / 2);
        const result = cb(makeRange(doc, node, start, mid), makeRange(doc, node, mid, end));
        return result < 0 ? bisectNode(doc, node, cb, start, mid) : result > 0 ? bisectNode(doc, node, cb, mid, end) : mid;
      };
      ({
        SHOW_ELEMENT,
        SHOW_TEXT,
        SHOW_CDATA_SECTION,
        FILTER_ACCEPT,
        FILTER_REJECT,
        FILTER_SKIP
      } = NodeFilter);
      filter2 = SHOW_ELEMENT | SHOW_TEXT | SHOW_CDATA_SECTION;
      getBoundingClientRect = (target) => {
        let top = Infinity, right = -Infinity, left = Infinity, bottom = -Infinity;
        for (const rect of target.getClientRects()) {
          left = Math.min(left, rect.left);
          top = Math.min(top, rect.top);
          right = Math.max(right, rect.right);
          bottom = Math.max(bottom, rect.bottom);
        }
        return new DOMRect(left, top, right - left, bottom - top);
      };
      getVisibleRange = (doc, start, end, mapRect) => {
        const acceptNode2 = (node) => {
          const name = node.localName?.toLowerCase();
          if (name === "script" || name === "style") return FILTER_REJECT;
          if (node.nodeType === 1) {
            const { left, right } = mapRect(node.getBoundingClientRect());
            if (right < start || left > end) return FILTER_REJECT;
            if (left >= start && right <= end) return FILTER_ACCEPT;
          } else {
            if (!node.nodeValue?.trim()) return FILTER_SKIP;
            const range2 = doc.createRange();
            range2.selectNodeContents(node);
            const { left, right } = mapRect(range2.getBoundingClientRect());
            if (right >= start && left <= end) return FILTER_ACCEPT;
          }
          return FILTER_SKIP;
        };
        const walker = doc.createTreeWalker(doc.body, filter2, { acceptNode: acceptNode2 });
        const nodes = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode())
          nodes.push(node);
        const from = nodes[0] ?? doc.body;
        const to = nodes[nodes.length - 1] ?? from;
        const startOffset = from.nodeType === 1 ? 0 : bisectNode(doc, from, (a2, b2) => {
          const p2 = mapRect(getBoundingClientRect(a2));
          const q2 = mapRect(getBoundingClientRect(b2));
          if (p2.right < start && q2.left > start) return 0;
          return q2.left > start ? -1 : 1;
        });
        const endOffset = to.nodeType === 1 ? 0 : bisectNode(doc, to, (a2, b2) => {
          const p2 = mapRect(getBoundingClientRect(a2));
          const q2 = mapRect(getBoundingClientRect(b2));
          if (p2.right < end && q2.left > end) return 0;
          return q2.left > end ? -1 : 1;
        });
        const range = doc.createRange();
        range.setStart(from, startOffset);
        range.setEnd(to, endOffset);
        return range;
      };
      selectionIsBackward = (sel) => {
        const range = document.createRange();
        range.setStart(sel.anchorNode, sel.anchorOffset);
        range.setEnd(sel.focusNode, sel.focusOffset);
        return range.collapsed;
      };
      setSelectionTo = (target, collapse2) => {
        let range;
        if (target.startContainer) range = target.cloneRange();
        else if (target.nodeType) {
          range = document.createRange();
          range.selectNode(target);
        }
        if (range) {
          const sel = range.startContainer.ownerDocument.defaultView.getSelection();
          if (sel) {
            sel.removeAllRanges();
            if (collapse2 === -1) range.collapse(true);
            else if (collapse2 === 1) range.collapse();
            sel.addRange(range);
          }
        }
      };
      getDirection = (doc) => {
        const { defaultView } = doc;
        const { writingMode, direction } = defaultView.getComputedStyle(doc.body);
        const vertical = writingMode === "vertical-rl" || writingMode === "vertical-lr";
        const rtl = doc.body.dir === "rtl" || direction === "rtl" || doc.documentElement.dir === "rtl";
        return { vertical, rtl };
      };
      getBackground = (doc) => {
        const bodyStyle = doc.defaultView.getComputedStyle(doc.body);
        return bodyStyle.backgroundColor === "rgba(0, 0, 0, 0)" && bodyStyle.backgroundImage === "none" ? doc.defaultView.getComputedStyle(doc.documentElement).background : bodyStyle.background;
      };
      makeMarginals = (length, part) => Array.from({ length }, () => {
        const div = document.createElement("div");
        const child = document.createElement("div");
        div.append(child);
        child.setAttribute("part", part);
        return div;
      });
      setStylesImportant = (el, styles) => {
        const { style } = el;
        for (const [k2, v2] of Object.entries(styles)) style.setProperty(k2, v2, "important");
      };
      View = class {
        #observer = new ResizeObserver(() => this.expand());
        #element = document.createElement("div");
        #iframe = document.createElement("iframe");
        #contentRange = document.createRange();
        #overlayer;
        #vertical = false;
        #rtl = false;
        #column = true;
        #size;
        #layout = {};
        constructor({ container, onExpand }) {
          this.container = container;
          this.onExpand = onExpand;
          this.#iframe.setAttribute("part", "filter");
          this.#element.append(this.#iframe);
          Object.assign(this.#element.style, {
            boxSizing: "content-box",
            position: "relative",
            overflow: "hidden",
            flex: "0 0 auto",
            width: "100%",
            height: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center"
          });
          Object.assign(this.#iframe.style, {
            overflow: "hidden",
            border: "0",
            display: "none",
            width: "100%",
            height: "100%"
          });
          this.#iframe.setAttribute("sandbox", "allow-same-origin allow-scripts");
          this.#iframe.setAttribute("scrolling", "no");
        }
        get element() {
          return this.#element;
        }
        get document() {
          return this.#iframe.contentDocument;
        }
        async load(src, afterLoad, beforeRender) {
          if (typeof src !== "string") throw new Error(`${src} is not string`);
          return new Promise((resolve) => {
            this.#iframe.addEventListener("load", () => {
              const doc = this.document;
              afterLoad?.(doc);
              this.#iframe.style.display = "block";
              const { vertical, rtl } = getDirection(doc);
              const background = getBackground(doc);
              this.#iframe.style.display = "none";
              this.#vertical = vertical;
              this.#rtl = rtl;
              this.#contentRange.selectNodeContents(doc.body);
              const layout = beforeRender?.({ vertical, rtl, background });
              this.#iframe.style.display = "block";
              this.render(layout);
              this.#observer.observe(doc.body);
              doc.fonts.ready.then(() => this.expand());
              resolve();
            }, { once: true });
            this.#iframe.src = src;
          });
        }
        render(layout) {
          if (!layout) return;
          this.#column = layout.flow !== "scrolled";
          this.#layout = layout;
          if (this.#column) this.columnize(layout);
          else this.scrolled(layout);
        }
        scrolled({ gap, columnWidth }) {
          const vertical = this.#vertical;
          const doc = this.document;
          setStylesImportant(doc.documentElement, {
            "box-sizing": "border-box",
            "padding": vertical ? `${gap}px 0` : `0 ${gap}px`,
            "column-width": "auto",
            "height": "auto",
            "width": "auto"
          });
          setStylesImportant(doc.body, {
            [vertical ? "max-height" : "max-width"]: `${columnWidth}px`,
            "margin": "auto"
          });
          this.setImageSize();
          this.expand();
        }
        columnize({ width, height, gap, columnWidth }) {
          const vertical = this.#vertical;
          this.#size = vertical ? height : width;
          const doc = this.document;
          setStylesImportant(doc.documentElement, {
            "box-sizing": "border-box",
            "column-width": `${Math.trunc(columnWidth)}px`,
            "column-gap": `${gap}px`,
            "column-fill": "auto",
            ...vertical ? { "width": `${width}px` } : { "height": `${height}px` },
            "padding": vertical ? `${gap / 2}px 0` : `0 ${gap / 2}px`,
            "overflow": "hidden",
            // force wrap long words
            "overflow-wrap": "break-word",
            // reset some potentially problematic props
            "position": "static",
            "border": "0",
            "margin": "0",
            "max-height": "none",
            "max-width": "none",
            "min-height": "none",
            "min-width": "none",
            // fix glyph clipping in WebKit
            "-webkit-line-box-contain": "block glyphs replaced"
          });
          setStylesImportant(doc.body, {
            "max-height": "none",
            "max-width": "none",
            "margin": "0"
          });
          this.setImageSize();
          this.expand();
        }
        setImageSize() {
          const { width, height, margin } = this.#layout;
          const vertical = this.#vertical;
          const doc = this.document;
          for (const el of doc.body.querySelectorAll("img, svg, video")) {
            const { maxHeight, maxWidth } = doc.defaultView.getComputedStyle(el);
            setStylesImportant(el, {
              "max-height": vertical ? maxHeight !== "none" && maxHeight !== "0px" ? maxHeight : "100%" : `${height - margin * 2}px`,
              "max-width": vertical ? `${width - margin * 2}px` : maxWidth !== "none" && maxWidth !== "0px" ? maxWidth : "100%",
              "object-fit": "contain",
              "page-break-inside": "avoid",
              "break-inside": "avoid",
              "box-sizing": "border-box"
            });
          }
        }
        expand() {
          const { documentElement } = this.document;
          if (this.#column) {
            const side = this.#vertical ? "height" : "width";
            const otherSide = this.#vertical ? "width" : "height";
            const contentRect = this.#contentRange.getBoundingClientRect();
            const rootRect = documentElement.getBoundingClientRect();
            const contentStart = this.#vertical ? 0 : this.#rtl ? rootRect.right - contentRect.right : contentRect.left - rootRect.left;
            const contentSize = contentStart + contentRect[side];
            const pageCount = Math.ceil(contentSize / this.#size);
            const expandedSize = pageCount * this.#size;
            this.#element.style.padding = "0";
            this.#iframe.style[side] = `${expandedSize}px`;
            this.#element.style[side] = `${expandedSize + this.#size * 2}px`;
            this.#iframe.style[otherSide] = "100%";
            this.#element.style[otherSide] = "100%";
            documentElement.style[side] = `${this.#size}px`;
            if (this.#overlayer) {
              this.#overlayer.element.style.margin = "0";
              this.#overlayer.element.style.left = this.#vertical ? "0" : `${this.#size}px`;
              this.#overlayer.element.style.top = this.#vertical ? `${this.#size}px` : "0";
              this.#overlayer.element.style[side] = `${expandedSize}px`;
              this.#overlayer.redraw();
            }
          } else {
            const side = this.#vertical ? "width" : "height";
            const otherSide = this.#vertical ? "height" : "width";
            const contentSize = documentElement.getBoundingClientRect()[side];
            const expandedSize = contentSize;
            const { margin } = this.#layout;
            const padding = this.#vertical ? `0 ${margin}px` : `${margin}px 0`;
            this.#element.style.padding = padding;
            this.#iframe.style[side] = `${expandedSize}px`;
            this.#element.style[side] = `${expandedSize}px`;
            this.#iframe.style[otherSide] = "100%";
            this.#element.style[otherSide] = "100%";
            if (this.#overlayer) {
              this.#overlayer.element.style.margin = padding;
              this.#overlayer.element.style.left = "0";
              this.#overlayer.element.style.top = "0";
              this.#overlayer.element.style[side] = `${expandedSize}px`;
              this.#overlayer.redraw();
            }
          }
          this.onExpand();
        }
        set overlayer(overlayer) {
          this.#overlayer = overlayer;
          this.#element.append(overlayer.element);
        }
        get overlayer() {
          return this.#overlayer;
        }
        destroy() {
          if (this.document) this.#observer.unobserve(this.document.body);
        }
      };
      Paginator = class extends HTMLElement {
        static observedAttributes = [
          "flow",
          "gap",
          "margin",
          "max-inline-size",
          "max-block-size",
          "max-column-count"
        ];
        #root = this.attachShadow({ mode: "closed" });
        #observer = new ResizeObserver(() => this.render());
        #top;
        #background;
        #container;
        #header;
        #footer;
        #view;
        #vertical = false;
        #rtl = false;
        #margin = 0;
        #index = -1;
        #anchor = 0;
        // anchor view to a fraction (0-1), Range, or Element
        #justAnchored = false;
        #locked = false;
        // while true, prevent any further navigation
        #styles;
        #styleMap = /* @__PURE__ */ new WeakMap();
        #mediaQuery = matchMedia("(prefers-color-scheme: dark)");
        #mediaQueryListener;
        #scrollBounds;
        #touchState;
        #touchScrolled;
        #lastVisibleRange;
        constructor() {
          super();
          this.#root.innerHTML = `<style>
        :host {
            display: block;
            container-type: size;
        }
        :host, #top {
            box-sizing: border-box;
            position: relative;
            overflow: hidden;
            width: 100%;
            height: 100%;
        }
        #top {
            --_gap: 7%;
            --_margin: 48px;
            --_max-inline-size: 720px;
            --_max-block-size: 1440px;
            --_max-column-count: 2;
            --_max-column-count-portrait: 1;
            --_max-column-count-spread: var(--_max-column-count);
            --_half-gap: calc(var(--_gap) / 2);
            --_max-width: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            --_max-height: var(--_max-block-size);
            display: grid;
            grid-template-columns:
                minmax(var(--_half-gap), 1fr)
                var(--_half-gap)
                minmax(0, calc(var(--_max-width) - var(--_gap)))
                var(--_half-gap)
                minmax(var(--_half-gap), 1fr);
            grid-template-rows:
                minmax(var(--_margin), 1fr)
                minmax(0, var(--_max-height))
                minmax(var(--_margin), 1fr);
            &.vertical {
                --_max-column-count-spread: var(--_max-column-count-portrait);
                --_max-width: var(--_max-block-size);
                --_max-height: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            }
            @container (orientation: portrait) {
                & {
                    --_max-column-count-spread: var(--_max-column-count-portrait);
                }
                &.vertical {
                    --_max-column-count-spread: var(--_max-column-count);
                }
            }
        }
        #background {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
        }
        #container {
            grid-column: 2 / 5;
            grid-row: 2;
            overflow: hidden;
        }
        :host([flow="scrolled"]) #container {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
            overflow: auto;
        }
        #header {
            grid-column: 3 / 4;
            grid-row: 1;
        }
        #footer {
            grid-column: 3 / 4;
            grid-row: 3;
            align-self: end;
        }
        #header, #footer {
            display: grid;
            height: var(--_margin);
        }
        :is(#header, #footer) > * {
            display: flex;
            align-items: center;
            min-width: 0;
        }
        :is(#header, #footer) > * > * {
            width: 100%;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
            text-align: center;
            font-size: .75em;
            opacity: .6;
        }
        </style>
        <div id="top">
            <div id="background" part="filter"></div>
            <div id="header"></div>
            <div id="container"></div>
            <div id="footer"></div>
        </div>
        `;
          this.#top = this.#root.getElementById("top");
          this.#background = this.#root.getElementById("background");
          this.#container = this.#root.getElementById("container");
          this.#header = this.#root.getElementById("header");
          this.#footer = this.#root.getElementById("footer");
          this.#observer.observe(this.#container);
          this.#container.addEventListener("scroll", () => this.dispatchEvent(new Event("scroll")));
          this.#container.addEventListener("scroll", debounce(() => {
            if (this.scrolled) {
              if (this.#justAnchored) this.#justAnchored = false;
              else this.#afterScroll("scroll");
            }
          }, 250));
          const opts = { passive: false };
          this.addEventListener("touchstart", this.#onTouchStart.bind(this), opts);
          this.addEventListener("touchmove", this.#onTouchMove.bind(this), opts);
          this.addEventListener("touchend", this.#onTouchEnd.bind(this));
          this.addEventListener("load", ({ detail: { doc } }) => {
            doc.addEventListener("touchstart", this.#onTouchStart.bind(this), opts);
            doc.addEventListener("touchmove", this.#onTouchMove.bind(this), opts);
            doc.addEventListener("touchend", this.#onTouchEnd.bind(this));
          });
          this.addEventListener("relocate", ({ detail }) => {
            if (detail.reason === "selection") setSelectionTo(this.#anchor, 0);
            else if (detail.reason === "navigation") {
              if (this.#anchor === 1) setSelectionTo(detail.range, 1);
              else if (typeof this.#anchor === "number")
                setSelectionTo(detail.range, -1);
              else setSelectionTo(this.#anchor, -1);
            }
          });
          const checkPointerSelection = debounce((range, sel) => {
            if (!sel.rangeCount) return;
            const selRange = sel.getRangeAt(0);
            const backward = selectionIsBackward(sel);
            if (backward && selRange.compareBoundaryPoints(Range.START_TO_START, range) < 0)
              this.prev();
            else if (!backward && selRange.compareBoundaryPoints(Range.END_TO_END, range) > 0)
              this.next();
          }, 700);
          this.addEventListener("load", ({ detail: { doc } }) => {
            let isPointerSelecting = false;
            doc.addEventListener("pointerdown", () => isPointerSelecting = true);
            doc.addEventListener("pointerup", () => isPointerSelecting = false);
            let isKeyboardSelecting = false;
            doc.addEventListener("keydown", () => isKeyboardSelecting = true);
            doc.addEventListener("keyup", () => isKeyboardSelecting = false);
            doc.addEventListener("selectionchange", () => {
              if (this.scrolled) return;
              const range = this.#lastVisibleRange;
              if (!range) return;
              const sel = doc.getSelection();
              if (!sel.rangeCount) return;
              if (isPointerSelecting && sel.type === "Range")
                checkPointerSelection(range, sel);
              else if (isKeyboardSelecting) {
                const selRange = sel.getRangeAt(0).cloneRange();
                const backward = selectionIsBackward(sel);
                if (!backward) selRange.collapse();
                this.#scrollToAnchor(selRange);
              }
            });
            doc.addEventListener("focusin", (e2) => this.scrolled ? null : (
              // NOTE: `requestAnimationFrame` is needed in WebKit
              requestAnimationFrame(() => this.#scrollToAnchor(e2.target))
            ));
          });
          this.#mediaQueryListener = () => {
            if (!this.#view) return;
            this.#background.style.background = getBackground(this.#view.document);
          };
          this.#mediaQuery.addEventListener("change", this.#mediaQueryListener);
        }
        attributeChangedCallback(name, _2, value) {
          switch (name) {
            case "flow":
              this.render();
              break;
            case "gap":
            case "margin":
            case "max-block-size":
            case "max-column-count":
              this.#top.style.setProperty("--_" + name, value);
              break;
            case "max-inline-size":
              this.#top.style.setProperty("--_" + name, value);
              this.render();
              break;
          }
        }
        open(book) {
          this.bookDir = book.dir;
          this.sections = book.sections;
          book.transformTarget?.addEventListener("data", ({ detail }) => {
            if (detail.type !== "text/css") return;
            const w2 = innerWidth;
            const h2 = innerHeight;
            detail.data = Promise.resolve(detail.data).then((data) => data.replace(/(?<=[{\s;])-epub-/gi, "").replace(/(\d*\.?\d+)vw/gi, (_2, d2) => parseFloat(d2) * w2 / 100 + "px").replace(/(\d*\.?\d+)vh/gi, (_2, d2) => parseFloat(d2) * h2 / 100 + "px").replace(/page-break-(after|before|inside)\s*:/gi, (_2, x2) => `-webkit-column-break-${x2}:`).replace(/break-(after|before|inside)\s*:\s*(avoid-)?page/gi, (_2, x2, y2) => `break-${x2}: ${y2 ?? ""}column`));
          });
        }
        #createView() {
          if (this.#view) {
            this.#view.destroy();
            this.#container.removeChild(this.#view.element);
          }
          this.#view = new View({
            container: this,
            onExpand: () => this.#scrollToAnchor(this.#anchor)
          });
          this.#container.append(this.#view.element);
          return this.#view;
        }
        #beforeRender({ vertical, rtl, background }) {
          this.#vertical = vertical;
          this.#rtl = rtl;
          this.#top.classList.toggle("vertical", vertical);
          this.#background.style.background = background;
          const { width, height } = this.#container.getBoundingClientRect();
          const size = vertical ? height : width;
          const style = getComputedStyle(this.#top);
          const maxInlineSize = parseFloat(style.getPropertyValue("--_max-inline-size"));
          const maxColumnCount = parseInt(style.getPropertyValue("--_max-column-count-spread"));
          const margin = parseFloat(style.getPropertyValue("--_margin"));
          this.#margin = margin;
          const g2 = parseFloat(style.getPropertyValue("--_gap")) / 100;
          const gap = -g2 / (g2 - 1) * size;
          const flow = this.getAttribute("flow");
          if (flow === "scrolled") {
            this.setAttribute("dir", vertical ? "rtl" : "ltr");
            this.#top.style.padding = "0";
            const columnWidth2 = maxInlineSize;
            this.heads = null;
            this.feet = null;
            this.#header.replaceChildren();
            this.#footer.replaceChildren();
            return { flow, margin, gap, columnWidth: columnWidth2 };
          }
          const divisor = Math.min(maxColumnCount, Math.ceil(size / maxInlineSize));
          const columnWidth = size / divisor - gap;
          this.setAttribute("dir", rtl ? "rtl" : "ltr");
          const marginalDivisor = vertical ? Math.min(2, Math.ceil(width / maxInlineSize)) : divisor;
          const marginalStyle = {
            gridTemplateColumns: `repeat(${marginalDivisor}, 1fr)`,
            gap: `${gap}px`,
            direction: this.bookDir === "rtl" ? "rtl" : "ltr"
          };
          Object.assign(this.#header.style, marginalStyle);
          Object.assign(this.#footer.style, marginalStyle);
          const heads = makeMarginals(marginalDivisor, "head");
          const feet = makeMarginals(marginalDivisor, "foot");
          this.heads = heads.map((el) => el.children[0]);
          this.feet = feet.map((el) => el.children[0]);
          this.#header.replaceChildren(...heads);
          this.#footer.replaceChildren(...feet);
          return { height, width, margin, gap, columnWidth };
        }
        render() {
          if (!this.#view) return;
          this.#view.render(this.#beforeRender({
            vertical: this.#vertical,
            rtl: this.#rtl
          }));
          this.#scrollToAnchor(this.#anchor);
        }
        get scrolled() {
          return this.getAttribute("flow") === "scrolled";
        }
        get scrollProp() {
          const { scrolled } = this;
          return this.#vertical ? scrolled ? "scrollLeft" : "scrollTop" : scrolled ? "scrollTop" : "scrollLeft";
        }
        get sideProp() {
          const { scrolled } = this;
          return this.#vertical ? scrolled ? "width" : "height" : scrolled ? "height" : "width";
        }
        get size() {
          return this.#container.getBoundingClientRect()[this.sideProp];
        }
        get viewSize() {
          return this.#view.element.getBoundingClientRect()[this.sideProp];
        }
        get start() {
          return Math.abs(this.#container[this.scrollProp]);
        }
        get end() {
          return this.start + this.size;
        }
        get page() {
          return Math.floor((this.start + this.end) / 2 / this.size);
        }
        get pages() {
          return Math.round(this.viewSize / this.size);
        }
        scrollBy(dx, dy) {
          const delta = this.#vertical ? dy : dx;
          const element = this.#container;
          const { scrollProp } = this;
          const [offset, a2, b2] = this.#scrollBounds;
          const rtl = this.#rtl;
          const min = rtl ? offset - b2 : offset - a2;
          const max = rtl ? offset + a2 : offset + b2;
          element[scrollProp] = Math.max(min, Math.min(
            max,
            element[scrollProp] + delta
          ));
        }
        snap(vx, vy) {
          const velocity = this.#vertical ? vy : vx;
          const [offset, a2, b2] = this.#scrollBounds;
          const { start, end, pages, size } = this;
          const min = Math.abs(offset) - a2;
          const max = Math.abs(offset) + b2;
          const d2 = velocity * (this.#rtl ? -size : size);
          const page = Math.floor(
            Math.max(min, Math.min(max, (start + end) / 2 + (isNaN(d2) ? 0 : d2))) / size
          );
          this.#scrollToPage(page, "snap").then(() => {
            const dir = page <= 0 ? -1 : page >= pages - 1 ? 1 : null;
            if (dir) return this.#goTo({
              index: this.#adjacentIndex(dir),
              anchor: dir < 0 ? () => 1 : () => 0
            });
          });
        }
        #onTouchStart(e2) {
          const touch = e2.changedTouches[0];
          this.#touchState = {
            x: touch?.screenX,
            y: touch?.screenY,
            t: e2.timeStamp,
            vx: 0,
            xy: 0
          };
        }
        #onTouchMove(e2) {
          const state = this.#touchState;
          if (state.pinched) return;
          state.pinched = globalThis.visualViewport.scale > 1;
          if (this.scrolled || state.pinched) return;
          if (e2.touches.length > 1) {
            if (this.#touchScrolled) e2.preventDefault();
            return;
          }
          e2.preventDefault();
          const touch = e2.changedTouches[0];
          const x2 = touch.screenX, y2 = touch.screenY;
          const dx = state.x - x2, dy = state.y - y2;
          const dt2 = e2.timeStamp - state.t;
          state.x = x2;
          state.y = y2;
          state.t = e2.timeStamp;
          state.vx = dx / dt2;
          state.vy = dy / dt2;
          this.#touchScrolled = true;
          this.scrollBy(dx, dy);
        }
        #onTouchEnd() {
          this.#touchScrolled = false;
          if (this.scrolled) return;
          requestAnimationFrame(() => {
            if (globalThis.visualViewport.scale === 1)
              this.snap(this.#touchState.vx, this.#touchState.vy);
          });
        }
        // allows one to process rects as if they were LTR and horizontal
        #getRectMapper() {
          if (this.scrolled) {
            const size = this.viewSize;
            const margin = this.#margin;
            return this.#vertical ? ({ left, right }) => ({ left: size - right - margin, right: size - left - margin }) : ({ top, bottom }) => ({ left: top + margin, right: bottom + margin });
          }
          const pxSize = this.pages * this.size;
          return this.#rtl ? ({ left, right }) => ({ left: pxSize - right, right: pxSize - left }) : this.#vertical ? ({ top, bottom }) => ({ left: top, right: bottom }) : (f2) => f2;
        }
        async #scrollToRect(rect, reason) {
          if (this.scrolled) {
            const offset2 = this.#getRectMapper()(rect).left - this.#margin;
            return this.#scrollTo(offset2, reason);
          }
          const offset = this.#getRectMapper()(rect).left;
          return this.#scrollToPage(Math.floor(offset / this.size) + (this.#rtl ? -1 : 1), reason);
        }
        async #scrollTo(offset, reason, smooth) {
          const element = this.#container;
          const { scrollProp, size } = this;
          if (element[scrollProp] === offset) {
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size];
            this.#afterScroll(reason);
            return;
          }
          if (this.scrolled && this.#vertical) offset = -offset;
          if ((reason === "snap" || smooth) && this.hasAttribute("animated")) return animate(
            element[scrollProp],
            offset,
            300,
            easeOutQuad,
            (x2) => element[scrollProp] = x2
          ).then(() => {
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size];
            this.#afterScroll(reason);
          });
          else {
            element[scrollProp] = offset;
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size];
            this.#afterScroll(reason);
          }
        }
        async #scrollToPage(page, reason, smooth) {
          const offset = this.size * (this.#rtl ? -page : page);
          return this.#scrollTo(offset, reason, smooth);
        }
        async scrollToAnchor(anchor, select) {
          return this.#scrollToAnchor(anchor, select ? "selection" : "navigation");
        }
        async #scrollToAnchor(anchor, reason = "anchor") {
          this.#anchor = anchor;
          const rects = uncollapse(anchor)?.getClientRects?.();
          if (rects) {
            const rect = Array.from(rects).find((r2) => r2.width > 0 && r2.height > 0) || rects[0];
            if (!rect) return;
            await this.#scrollToRect(rect, reason);
            return;
          }
          if (this.scrolled) {
            await this.#scrollTo(anchor * this.viewSize, reason);
            return;
          }
          const { pages } = this;
          if (!pages) return;
          const textPages = pages - 2;
          const newPage = Math.round(anchor * (textPages - 1));
          await this.#scrollToPage(newPage + 1, reason);
        }
        #getVisibleRange() {
          if (this.scrolled) return getVisibleRange(
            this.#view.document,
            this.start + this.#margin,
            this.end - this.#margin,
            this.#getRectMapper()
          );
          const size = this.#rtl ? -this.size : this.size;
          return getVisibleRange(
            this.#view.document,
            this.start - size,
            this.end - size,
            this.#getRectMapper()
          );
        }
        #afterScroll(reason) {
          const range = this.#getVisibleRange();
          this.#lastVisibleRange = range;
          if (reason !== "selection" && reason !== "navigation" && reason !== "anchor")
            this.#anchor = range;
          else this.#justAnchored = true;
          const index = this.#index;
          const detail = { reason, range, index };
          if (this.scrolled) detail.fraction = this.start / this.viewSize;
          else if (this.pages > 0) {
            const { page, pages } = this;
            this.#header.style.visibility = page > 1 ? "visible" : "hidden";
            detail.fraction = (page - 1) / (pages - 2);
            detail.size = 1 / (pages - 2);
          }
          this.dispatchEvent(new CustomEvent("relocate", { detail }));
        }
        async #display(promise) {
          const { index, src, anchor, onLoad, select } = await promise;
          this.#index = index;
          const hasFocus = this.#view?.document?.hasFocus();
          if (src) {
            const view = this.#createView();
            const afterLoad = (doc) => {
              if (doc.head) {
                const $styleBefore = doc.createElement("style");
                doc.head.prepend($styleBefore);
                const $style = doc.createElement("style");
                doc.head.append($style);
                this.#styleMap.set(doc, [$styleBefore, $style]);
              }
              onLoad?.({ doc, index });
            };
            const beforeRender = this.#beforeRender.bind(this);
            await view.load(src, afterLoad, beforeRender);
            this.dispatchEvent(new CustomEvent("create-overlayer", {
              detail: {
                doc: view.document,
                index,
                attach: (overlayer) => view.overlayer = overlayer
              }
            }));
            this.#view = view;
          }
          await this.scrollToAnchor((typeof anchor === "function" ? anchor(this.#view.document) : anchor) ?? 0, select);
          if (hasFocus) this.focusView();
        }
        #canGoToIndex(index) {
          return index >= 0 && index <= this.sections.length - 1;
        }
        async #goTo({ index, anchor, select }) {
          if (index === this.#index) await this.#display({ index, anchor, select });
          else {
            const oldIndex = this.#index;
            const onLoad = (detail) => {
              this.sections[oldIndex]?.unload?.();
              this.setStyles(this.#styles);
              this.dispatchEvent(new CustomEvent("load", { detail }));
            };
            await this.#display(Promise.resolve(this.sections[index].load()).then((src) => ({ index, src, anchor, onLoad, select })).catch((e2) => {
              console.warn(e2);
              console.warn(new Error(`Failed to load section ${index}`));
              return {};
            }));
          }
        }
        async goTo(target) {
          if (this.#locked) return;
          const resolved = await target;
          if (this.#canGoToIndex(resolved.index)) return this.#goTo(resolved);
        }
        #scrollPrev(distance) {
          if (!this.#view) return true;
          if (this.scrolled) {
            if (this.start > 0) return this.#scrollTo(
              Math.max(0, this.start - (distance ?? this.size)),
              null,
              true
            );
            return true;
          }
          if (this.atStart) return;
          const page = this.page - 1;
          return this.#scrollToPage(page, "page", true).then(() => page <= 0);
        }
        #scrollNext(distance) {
          if (!this.#view) return true;
          if (this.scrolled) {
            if (this.viewSize - this.end > 2) return this.#scrollTo(
              Math.min(this.viewSize, distance ? this.start + distance : this.end),
              null,
              true
            );
            return true;
          }
          if (this.atEnd) return;
          const page = this.page + 1;
          const pages = this.pages;
          return this.#scrollToPage(page, "page", true).then(() => page >= pages - 1);
        }
        get atStart() {
          return this.#adjacentIndex(-1) == null && this.page <= 1;
        }
        get atEnd() {
          return this.#adjacentIndex(1) == null && this.page >= this.pages - 2;
        }
        #adjacentIndex(dir) {
          for (let index = this.#index + dir; this.#canGoToIndex(index); index += dir)
            if (this.sections[index]?.linear !== "no") return index;
        }
        async #turnPage(dir, distance) {
          if (this.#locked) return;
          this.#locked = true;
          const prev = dir === -1;
          const shouldGo = await (prev ? this.#scrollPrev(distance) : this.#scrollNext(distance));
          if (shouldGo) await this.#goTo({
            index: this.#adjacentIndex(dir),
            anchor: prev ? () => 1 : () => 0
          });
          if (shouldGo || !this.hasAttribute("animated")) await wait(100);
          this.#locked = false;
        }
        prev(distance) {
          return this.#turnPage(-1, distance);
        }
        next(distance) {
          return this.#turnPage(1, distance);
        }
        prevSection() {
          return this.goTo({ index: this.#adjacentIndex(-1) });
        }
        nextSection() {
          return this.goTo({ index: this.#adjacentIndex(1) });
        }
        firstSection() {
          const index = this.sections.findIndex((section) => section.linear !== "no");
          return this.goTo({ index });
        }
        lastSection() {
          const index = this.sections.findLastIndex((section) => section.linear !== "no");
          return this.goTo({ index });
        }
        getContents() {
          if (this.#view) return [{
            index: this.#index,
            overlayer: this.#view.overlayer,
            doc: this.#view.document
          }];
          return [];
        }
        setStyles(styles) {
          this.#styles = styles;
          const $$styles = this.#styleMap.get(this.#view?.document);
          if (!$$styles) return;
          const [$beforeStyle, $style] = $$styles;
          if (Array.isArray(styles)) {
            const [beforeStyle, style] = styles;
            $beforeStyle.textContent = beforeStyle;
            $style.textContent = style;
          } else $style.textContent = styles;
          requestAnimationFrame(() => this.#background.style.background = getBackground(this.#view.document));
          this.#view?.document?.fonts?.ready?.then(() => this.#view.expand());
        }
        focusView() {
          this.#view.document.defaultView.focus();
        }
        destroy() {
          this.#observer.unobserve(this);
          this.#view.destroy();
          this.#view = null;
          this.sections[this.#index]?.unload?.();
          this.#mediaQuery.removeEventListener("change", this.#mediaQueryListener);
        }
      };
      customElements.define("foliate-paginator", Paginator);
    }
  });

  // ../fol/search.js
  var search_exports = {};
  __export(search_exports, {
    search: () => search,
    searchMatcher: () => searchMatcher
  });
  var CONTEXT_LENGTH, normalizeWhitespace2, makeExcerpt, simpleSearch, segmenterSearch, search, searchMatcher;
  var init_search = __esm({
    "../fol/search.js"() {
      CONTEXT_LENGTH = 50;
      normalizeWhitespace2 = (str) => str.replace(/\s+/g, " ");
      makeExcerpt = (strs, { startIndex, startOffset, endIndex, endOffset }) => {
        const start = strs[startIndex];
        const end = strs[endIndex];
        const match = start === end ? start.slice(startOffset, endOffset) : start.slice(startOffset) + strs.slice(start + 1, end).join("") + end.slice(0, endOffset);
        const trimmedStart = normalizeWhitespace2(start.slice(0, startOffset)).trimStart();
        const trimmedEnd = normalizeWhitespace2(end.slice(endOffset)).trimEnd();
        const ellipsisPre = trimmedStart.length < CONTEXT_LENGTH ? "" : "…";
        const ellipsisPost = trimmedEnd.length < CONTEXT_LENGTH ? "" : "…";
        const pre = `${ellipsisPre}${trimmedStart.slice(-CONTEXT_LENGTH)}`;
        const post = `${trimmedEnd.slice(0, CONTEXT_LENGTH)}${ellipsisPost}`;
        return { pre, match, post };
      };
      simpleSearch = function* (strs, query, options = {}) {
        const { locales = "en", sensitivity } = options;
        const matchCase = sensitivity === "variant";
        const haystack = strs.join("");
        const lowerHaystack = matchCase ? haystack : haystack.toLocaleLowerCase(locales);
        const needle = matchCase ? query : query.toLocaleLowerCase(locales);
        const needleLength = needle.length;
        let index = -1;
        let strIndex = -1;
        let sum = 0;
        do {
          index = lowerHaystack.indexOf(needle, index + 1);
          if (index > -1) {
            while (sum <= index) sum += strs[++strIndex].length;
            const startIndex = strIndex;
            const startOffset = index - (sum - strs[strIndex].length);
            const end = index + needleLength;
            while (sum <= end) sum += strs[++strIndex].length;
            const endIndex = strIndex;
            const endOffset = end - (sum - strs[strIndex].length);
            const range = { startIndex, startOffset, endIndex, endOffset };
            yield { range, excerpt: makeExcerpt(strs, range) };
          }
        } while (index > -1);
      };
      segmenterSearch = function* (strs, query, options = {}) {
        const { locales = "en", granularity = "word", sensitivity = "base" } = options;
        let segmenter, collator;
        try {
          segmenter = new Intl.Segmenter(locales, { usage: "search", granularity });
          collator = new Intl.Collator(locales, { sensitivity });
        } catch (e2) {
          console.warn(e2);
          segmenter = new Intl.Segmenter("en", { usage: "search", granularity });
          collator = new Intl.Collator("en", { sensitivity });
        }
        const queryLength = Array.from(segmenter.segment(query)).length;
        const substrArr = [];
        let strIndex = 0;
        let segments = segmenter.segment(strs[strIndex])[Symbol.iterator]();
        main: while (strIndex < strs.length) {
          while (substrArr.length < queryLength) {
            const { done, value } = segments.next();
            if (done) {
              strIndex++;
              if (strIndex < strs.length) {
                segments = segmenter.segment(strs[strIndex])[Symbol.iterator]();
                continue;
              } else break main;
            }
            const { index, segment } = value;
            if (!/[^\p{Format}]/u.test(segment)) continue;
            if (/\s/u.test(segment)) {
              if (!/\s/u.test(substrArr[substrArr.length - 1]?.segment))
                substrArr.push({ strIndex, index, segment: " " });
              continue;
            }
            value.strIndex = strIndex;
            substrArr.push(value);
          }
          const substr = substrArr.map((x2) => x2.segment).join("");
          if (collator.compare(query, substr) === 0) {
            const endIndex = strIndex;
            const lastSeg = substrArr[substrArr.length - 1];
            const endOffset = lastSeg.index + lastSeg.segment.length;
            const startIndex = substrArr[0].strIndex;
            const startOffset = substrArr[0].index;
            const range = { startIndex, startOffset, endIndex, endOffset };
            yield { range, excerpt: makeExcerpt(strs, range) };
          }
          substrArr.shift();
        }
      };
      search = (strs, query, options) => {
        const { granularity = "grapheme", sensitivity = "base" } = options;
        if (!Intl?.Segmenter || granularity === "grapheme" && (sensitivity === "variant" || sensitivity === "accent"))
          return simpleSearch(strs, query, options);
        return segmenterSearch(strs, query, options);
      };
      searchMatcher = (textWalker2, opts) => {
        const { defaultLocale, matchCase, matchDiacritics, matchWholeWords, acceptNode: acceptNode2 } = opts;
        return function* (doc, query) {
          const iter = textWalker2(doc, function* (strs, makeRange2) {
            for (const result of search(strs, query, {
              locales: doc.body.lang || doc.documentElement.lang || defaultLocale || "en",
              granularity: matchWholeWords ? "word" : "grapheme",
              sensitivity: matchDiacritics && matchCase ? "variant" : matchDiacritics && !matchCase ? "accent" : !matchDiacritics && matchCase ? "case" : "base"
            })) {
              const { startIndex, startOffset, endIndex, endOffset } = result.range;
              result.range = makeRange2(startIndex, startOffset, endIndex, endOffset);
              yield result;
            }
          }, acceptNode2);
          for (const result of iter) yield result;
        };
      };
    }
  });

  // entrada.js
  var entrada_exports = {};
  __export(entrada_exports, {
    Overlayer: () => Overlayer,
    abrirZip: () => abrirZip,
    makeBook: () => makeBook
  });

  // ../fol/view.js
  init_epubcfi();

  // ../fol/progress.js
  var assignIDs = (toc) => {
    let id = 0;
    const assignID = (item) => {
      item.id = id++;
      if (item.subitems) for (const subitem of item.subitems) assignID(subitem);
    };
    for (const item of toc) assignID(item);
    return toc;
  };
  var flatten = (items) => items.map((item) => item.subitems?.length ? [item, flatten(item.subitems)].flat() : item).flat();
  var TOCProgress = class {
    async init({ toc, ids, splitHref, getFragment }) {
      assignIDs(toc);
      const items = flatten(toc);
      const grouped = /* @__PURE__ */ new Map();
      for (const [i2, item] of items.entries()) {
        const [id, fragment] = await splitHref(item?.href) ?? [];
        const value = { fragment, item };
        if (grouped.has(id)) grouped.get(id).items.push(value);
        else grouped.set(id, { prev: items[i2 - 1], items: [value] });
      }
      const map = /* @__PURE__ */ new Map();
      for (const [i2, id] of ids.entries()) {
        if (grouped.has(id)) map.set(id, grouped.get(id));
        else map.set(id, map.get(ids[i2 - 1]));
      }
      this.ids = ids;
      this.map = map;
      this.getFragment = getFragment;
    }
    getProgress(index, range) {
      if (!this.ids) return;
      const id = this.ids[index];
      const obj = this.map.get(id);
      if (!obj) return null;
      const { prev, items } = obj;
      if (!items) return prev;
      if (!range || items.length === 1 && !items[0].fragment) return items[0].item;
      const doc = range.startContainer.getRootNode();
      for (const [i2, { fragment }] of items.entries()) {
        const el = this.getFragment(doc, fragment);
        if (!el) continue;
        if (range.comparePoint(el, 0) > 0)
          return items[i2 - 1]?.item ?? prev;
      }
      return items[items.length - 1].item;
    }
  };
  var SectionProgress = class {
    constructor(sections, sizePerLoc, sizePerTimeUnit) {
      this.sizes = sections.map((s2) => s2.linear != "no" && s2.size > 0 ? s2.size : 0);
      this.sizePerLoc = sizePerLoc;
      this.sizePerTimeUnit = sizePerTimeUnit;
      this.sizeTotal = this.sizes.reduce((a2, b2) => a2 + b2, 0);
      this.sectionFractions = this.#getSectionFractions();
    }
    #getSectionFractions() {
      const { sizeTotal } = this;
      const results = [0];
      let sum = 0;
      for (const size of this.sizes) results.push((sum += size) / sizeTotal);
      return results;
    }
    // get progress given index of and fractions within a section
    getProgress(index, fractionInSection, pageFraction = 0) {
      const { sizes, sizePerLoc, sizePerTimeUnit, sizeTotal } = this;
      const sizeInSection = sizes[index] ?? 0;
      const sizeBefore = sizes.slice(0, index).reduce((a2, b2) => a2 + b2, 0);
      const size = sizeBefore + fractionInSection * sizeInSection;
      const nextSize = size + pageFraction * sizeInSection;
      const remainingTotal = sizeTotal - size;
      const remainingSection = (1 - fractionInSection) * sizeInSection;
      return {
        fraction: nextSize / sizeTotal,
        section: {
          current: index,
          total: sizes.length
        },
        location: {
          current: Math.floor(size / sizePerLoc),
          next: Math.floor(nextSize / sizePerLoc),
          total: Math.ceil(sizeTotal / sizePerLoc)
        },
        time: {
          section: remainingSection / sizePerTimeUnit,
          total: remainingTotal / sizePerTimeUnit
        }
      };
    }
    // the inverse of `getProgress`
    // get index of and fraction in section based on total fraction
    getSection(fraction) {
      if (fraction <= 0) return [0, 0];
      if (fraction >= 1) return [this.sizes.length - 1, 1];
      fraction = fraction + Number.EPSILON;
      const { sizeTotal } = this;
      let index = this.sectionFractions.findIndex((x2) => x2 > fraction) - 1;
      if (index < 0) return [0, 0];
      while (!this.sizes[index]) index++;
      const fractionInSection = (fraction - this.sectionFractions[index]) / (this.sizes[index] / sizeTotal);
      return [index, fractionInSection];
    }
  };

  // ../fol/overlayer.js
  var createSVGElement = (tag) => document.createElementNS("http://www.w3.org/2000/svg", tag);
  var Overlayer = class {
    #svg = createSVGElement("svg");
    #map = /* @__PURE__ */ new Map();
    constructor() {
      Object.assign(this.#svg.style, {
        position: "absolute",
        top: "0",
        left: "0",
        width: "100%",
        height: "100%",
        pointerEvents: "none"
      });
    }
    get element() {
      return this.#svg;
    }
    add(key, range, draw, options) {
      if (this.#map.has(key)) this.remove(key);
      if (typeof range === "function") range = range(this.#svg.getRootNode());
      const rects = range.getClientRects();
      const element = draw(rects, options);
      this.#svg.append(element);
      this.#map.set(key, { range, draw, options, element, rects });
    }
    remove(key) {
      if (!this.#map.has(key)) return;
      this.#svg.removeChild(this.#map.get(key).element);
      this.#map.delete(key);
    }
    redraw() {
      for (const obj of this.#map.values()) {
        const { range, draw, options, element } = obj;
        this.#svg.removeChild(element);
        const rects = range.getClientRects();
        const el = draw(rects, options);
        this.#svg.append(el);
        obj.element = el;
        obj.rects = rects;
      }
    }
    hitTest({ x: x2, y: y2 }) {
      const arr = Array.from(this.#map.entries());
      for (let i2 = arr.length - 1; i2 >= 0; i2--) {
        const [key, obj] = arr[i2];
        for (const { left, top, right, bottom } of obj.rects)
          if (top <= y2 && left <= x2 && bottom > y2 && right > x2)
            return [key, obj.range];
      }
      return [];
    }
    static underline(rects, options = {}) {
      const { color = "red", width: strokeWidth = 2, writingMode } = options;
      const g2 = createSVGElement("g");
      g2.setAttribute("fill", color);
      if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
        for (const { right, top, height } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", right - strokeWidth);
          el.setAttribute("y", top);
          el.setAttribute("height", height);
          el.setAttribute("width", strokeWidth);
          g2.append(el);
        }
      else for (const { left, bottom, width } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", left);
        el.setAttribute("y", bottom - strokeWidth);
        el.setAttribute("height", strokeWidth);
        el.setAttribute("width", width);
        g2.append(el);
      }
      return g2;
    }
    static strikethrough(rects, options = {}) {
      const { color = "red", width: strokeWidth = 2, writingMode } = options;
      const g2 = createSVGElement("g");
      g2.setAttribute("fill", color);
      if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
        for (const { right, left, top, height } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", (right + left) / 2);
          el.setAttribute("y", top);
          el.setAttribute("height", height);
          el.setAttribute("width", strokeWidth);
          g2.append(el);
        }
      else for (const { left, top, bottom, width } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", left);
        el.setAttribute("y", (top + bottom) / 2);
        el.setAttribute("height", strokeWidth);
        el.setAttribute("width", width);
        g2.append(el);
      }
      return g2;
    }
    static squiggly(rects, options = {}) {
      const { color = "red", width: strokeWidth = 2, writingMode } = options;
      const g2 = createSVGElement("g");
      g2.setAttribute("fill", "none");
      g2.setAttribute("stroke", color);
      g2.setAttribute("stroke-width", strokeWidth);
      const block = strokeWidth * 1.5;
      if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
        for (const { right, top, height } of rects) {
          const el = createSVGElement("path");
          const n2 = Math.round(height / block / 1.5);
          const inline = height / n2;
          const ls = Array.from(
            { length: n2 },
            (_2, i2) => `l${i2 % 2 ? -block : block} ${inline}`
          ).join("");
          el.setAttribute("d", `M${right} ${top}${ls}`);
          g2.append(el);
        }
      else for (const { left, bottom, width } of rects) {
        const el = createSVGElement("path");
        const n2 = Math.round(width / block / 1.5);
        const inline = width / n2;
        const ls = Array.from(
          { length: n2 },
          (_2, i2) => `l${inline} ${i2 % 2 ? block : -block}`
        ).join("");
        el.setAttribute("d", `M${left} ${bottom}${ls}`);
        g2.append(el);
      }
      return g2;
    }
    static highlight(rects, options = {}) {
      const { color = "red" } = options;
      const g2 = createSVGElement("g");
      g2.setAttribute("fill", color);
      g2.style.opacity = "var(--overlayer-highlight-opacity, .3)";
      g2.style.mixBlendMode = "var(--overlayer-highlight-blend-mode, normal)";
      for (const { left, top, height, width } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", left);
        el.setAttribute("y", top);
        el.setAttribute("height", height);
        el.setAttribute("width", width);
        g2.append(el);
      }
      return g2;
    }
    static outline(rects, options = {}) {
      const { color = "red", width: strokeWidth = 3, radius = 3 } = options;
      const g2 = createSVGElement("g");
      g2.setAttribute("fill", "none");
      g2.setAttribute("stroke", color);
      g2.setAttribute("stroke-width", strokeWidth);
      for (const { left, top, height, width } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", left);
        el.setAttribute("y", top);
        el.setAttribute("height", height);
        el.setAttribute("width", width);
        el.setAttribute("rx", radius);
        g2.append(el);
      }
      return g2;
    }
    // make an exact copy of an image in the overlay
    // one can then apply filters to the entire element, without affecting them;
    // it's a bit silly and probably better to just invert images twice
    // (though the color will be off in that case if you do heu-rotate)
    static copyImage([rect], options = {}) {
      const { src } = options;
      const image = createSVGElement("image");
      const { left, top, height, width } = rect;
      image.setAttribute("href", src);
      image.setAttribute("x", left);
      image.setAttribute("y", top);
      image.setAttribute("height", height);
      image.setAttribute("width", width);
      return image;
    }
  };

  // ../fol/text-walker.js
  var walkRange = (range, walker) => {
    const nodes = [];
    for (let node = walker.currentNode; node; node = walker.nextNode()) {
      const compare = range.comparePoint(node, 0);
      if (compare === 0) nodes.push(node);
      else if (compare > 0) break;
    }
    return nodes;
  };
  var walkDocument = (_2, walker) => {
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      nodes.push(node);
    return nodes;
  };
  var filter = NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION;
  var acceptNode = (node) => {
    if (node.nodeType === 1) {
      const name = node.tagName.toLowerCase();
      if (name === "script" || name === "style") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_SKIP;
    }
    return NodeFilter.FILTER_ACCEPT;
  };
  var textWalker = function* (x2, func, filterFunc) {
    const root = x2.commonAncestorContainer ?? x2.body ?? x2;
    const walker = document.createTreeWalker(root, filter, { acceptNode: filterFunc || acceptNode });
    const walk = x2.commonAncestorContainer ? walkRange : walkDocument;
    const nodes = walk(x2, walker);
    const strs = nodes.map((node) => node.nodeValue ?? "");
    const makeRange2 = (startIndex, startOffset, endIndex, endOffset) => {
      const range = document.createRange();
      range.setStart(nodes[startIndex], startOffset);
      range.setEnd(nodes[endIndex], endOffset);
      return range;
    };
    for (const match of func(strs, makeRange2)) yield match;
  };

  // ../fol/view.js
  var SEARCH_PREFIX = "foliate-search:";
  var isZip = async (file) => {
    const arr = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    return arr[0] === 80 && arr[1] === 75 && arr[2] === 3 && arr[3] === 4;
  };
  var isPDF = async (file) => {
    const arr = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    return arr[0] === 37 && arr[1] === 80 && arr[2] === 68 && arr[3] === 70 && arr[4] === 45;
  };
  var isCBZ = ({ name, type }) => type === "application/vnd.comicbook+zip" || name.endsWith(".cbz");
  var isFB2 = ({ name, type }) => type === "application/x-fictionbook+xml" || name.endsWith(".fb2");
  var isFBZ = ({ name, type }) => type === "application/x-zip-compressed-fb2" || name.endsWith(".fb2.zip") || name.endsWith(".fbz");
  var makeZipLoader = async (file) => {
    const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await Promise.resolve().then(() => (init_zip(), zip_exports));
    configure({ useWebWorkers: false });
    const reader = new ZipReader(new BlobReader(file));
    const entries = await reader.getEntries();
    const map = new Map(entries.map((entry) => [entry.filename, entry]));
    const load = (f2) => (name, ...args) => map.has(name) ? f2(map.get(name), ...args) : null;
    const loadText = load((entry) => entry.getData(new TextWriter()));
    const loadBlob = load((entry, type) => entry.getData(new BlobWriter(type)));
    const getSize = (name) => map.get(name)?.uncompressedSize ?? 0;
    return { entries, loadText, loadBlob, getSize };
  };
  var getFileEntries = async (entry) => entry.isFile ? entry : (await Promise.all(Array.from(
    await new Promise((resolve, reject) => entry.createReader().readEntries((entries) => resolve(entries), (error) => reject(error))),
    getFileEntries
  ))).flat();
  var makeDirectoryLoader = async (entry) => {
    const entries = await getFileEntries(entry);
    const files = await Promise.all(
      entries.map((entry2) => new Promise((resolve, reject) => entry2.file(
        (file) => resolve([file, entry2.fullPath]),
        (error) => reject(error)
      )))
    );
    const map = new Map(files.map(([file, path]) => [path.replace(entry.fullPath + "/", ""), file]));
    const decoder = new TextDecoder();
    const decode = (x2) => x2 ? decoder.decode(x2) : null;
    const getBuffer = (name) => map.get(name)?.arrayBuffer() ?? null;
    const loadText = async (name) => decode(await getBuffer(name));
    const loadBlob = (name) => map.get(name);
    const getSize = (name) => map.get(name)?.size ?? 0;
    return { loadText, loadBlob, getSize };
  };
  var ResponseError = class extends Error {
  };
  var NotFoundError = class extends Error {
  };
  var UnsupportedTypeError = class extends Error {
  };
  var fetchFile = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new ResponseError(
      `${res.status} ${res.statusText}`,
      { cause: res }
    );
    return new File([await res.blob()], new URL(res.url).pathname);
  };
  var makeBook = async (file) => {
    if (typeof file === "string") file = await fetchFile(file);
    let book;
    if (file.isDirectory) {
      const loader = await makeDirectoryLoader(file);
      const { EPUB: EPUB2 } = await Promise.resolve().then(() => (init_epub(), epub_exports));
      book = await new EPUB2(loader).init();
    } else if (!file.size) throw new NotFoundError("File not found");
    else if (await isZip(file)) {
      const loader = await makeZipLoader(file);
      if (isCBZ(file)) {
        const { makeComicBook: makeComicBook2 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
        book = makeComicBook2(loader, file);
      } else if (isFBZ(file)) {
        const { makeFB2: makeFB22 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
        const { entries } = loader;
        const entry = entries.find((entry2) => entry2.filename.endsWith(".fb2"));
        const blob = await loader.loadBlob((entry ?? entries[0]).filename);
        book = await makeFB22(blob);
      } else {
        const { EPUB: EPUB2 } = await Promise.resolve().then(() => (init_epub(), epub_exports));
        book = await new EPUB2(loader).init();
      }
    } else if (await isPDF(file)) {
      const { makePDF: makePDF2 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
      book = await makePDF2(file);
    } else {
      const { isMOBI: isMOBI2, MOBI: MOBI2 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
      if (await isMOBI2(file)) {
        const fflate = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
        book = await new MOBI2({ unzlib: fflate.unzlibSync }).open(file);
      } else if (isFB2(file)) {
        const { makeFB2: makeFB22 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
        book = await makeFB22(file);
      }
    }
    if (!book) throw new UnsupportedTypeError("File type not supported");
    return book;
  };
  var CursorAutohider = class _CursorAutohider {
    #timeout;
    #el;
    #check;
    #state;
    constructor(el, check, state = {}) {
      this.#el = el;
      this.#check = check;
      this.#state = state;
      if (this.#state.hidden) this.hide();
      this.#el.addEventListener("mousemove", ({ screenX, screenY }) => {
        if (screenX === this.#state.x && screenY === this.#state.y) return;
        this.#state.x = screenX, this.#state.y = screenY;
        this.show();
        if (this.#timeout) clearTimeout(this.#timeout);
        if (check()) this.#timeout = setTimeout(this.hide.bind(this), 1e3);
      }, false);
    }
    cloneFor(el) {
      return new _CursorAutohider(el, this.#check, this.#state);
    }
    hide() {
      this.#el.style.cursor = "none";
      this.#state.hidden = true;
    }
    show() {
      this.#el.style.removeProperty("cursor");
      this.#state.hidden = false;
    }
  };
  var History = class extends EventTarget {
    #arr = [];
    #index = -1;
    pushState(x2) {
      const last = this.#arr[this.#index];
      if (last === x2 || last?.fraction && last.fraction === x2.fraction) return;
      this.#arr[++this.#index] = x2;
      this.#arr.length = this.#index + 1;
      this.dispatchEvent(new Event("index-change"));
    }
    replaceState(x2) {
      const index = this.#index;
      this.#arr[index] = x2;
    }
    back() {
      const index = this.#index;
      if (index <= 0) return;
      const detail = { state: this.#arr[index - 1] };
      this.#index = index - 1;
      this.dispatchEvent(new CustomEvent("popstate", { detail }));
      this.dispatchEvent(new Event("index-change"));
    }
    forward() {
      const index = this.#index;
      if (index >= this.#arr.length - 1) return;
      const detail = { state: this.#arr[index + 1] };
      this.#index = index + 1;
      this.dispatchEvent(new CustomEvent("popstate", { detail }));
      this.dispatchEvent(new Event("index-change"));
    }
    get canGoBack() {
      return this.#index > 0;
    }
    get canGoForward() {
      return this.#index < this.#arr.length - 1;
    }
    clear() {
      this.#arr = [];
      this.#index = -1;
    }
  };
  var languageInfo = (lang) => {
    if (!lang) return {};
    try {
      const canonical = Intl.getCanonicalLocales(lang)[0];
      const locale = new Intl.Locale(canonical);
      const isCJK = ["zh", "ja", "kr"].includes(locale.language);
      const direction = (locale.getTextInfo?.() ?? locale.textInfo)?.direction;
      return { canonical, locale, isCJK, direction };
    } catch (e2) {
      console.warn(e2);
      return {};
    }
  };
  var View2 = class extends HTMLElement {
    #root = this.attachShadow({ mode: "closed" });
    #sectionProgress;
    #tocProgress;
    #pageProgress;
    #searchResults = /* @__PURE__ */ new Map();
    #searchDraw;
    #searchDrawOptions;
    #cursorAutohider = new CursorAutohider(this, () => this.hasAttribute("autohide-cursor"));
    isFixedLayout = false;
    lastLocation;
    history = new History();
    constructor() {
      super();
      this.history.addEventListener("popstate", ({ detail }) => {
        const resolved = this.resolveNavigation(detail.state);
        this.renderer.goTo(resolved);
      });
    }
    async open(book) {
      if (typeof book === "string" || typeof book.arrayBuffer === "function" || book.isDirectory) book = await makeBook(book);
      this.book = book;
      this.language = languageInfo(book.metadata?.language);
      if (book.splitTOCHref && book.getTOCFragment) {
        const ids = book.sections.map((s2) => s2.id);
        this.#sectionProgress = new SectionProgress(book.sections, 1500, 1600);
        const splitHref = book.splitTOCHref.bind(book);
        const getFragment = book.getTOCFragment.bind(book);
        this.#tocProgress = new TOCProgress();
        await this.#tocProgress.init({
          toc: book.toc ?? [],
          ids,
          splitHref,
          getFragment
        });
        this.#pageProgress = new TOCProgress();
        await this.#pageProgress.init({
          toc: book.pageList ?? [],
          ids,
          splitHref,
          getFragment
        });
      }
      this.isFixedLayout = this.book.rendition?.layout === "pre-paginated";
      if (this.isFixedLayout) {
        await Promise.resolve().then(() => (init_fixed_layout(), fixed_layout_exports));
        this.renderer = document.createElement("foliate-fxl");
      } else {
        await Promise.resolve().then(() => (init_paginator(), paginator_exports));
        this.renderer = document.createElement("foliate-paginator");
      }
      this.renderer.setAttribute("exportparts", "head,foot,filter");
      this.renderer.addEventListener("load", (e2) => this.#onLoad(e2.detail));
      this.renderer.addEventListener("relocate", (e2) => this.#onRelocate(e2.detail));
      this.renderer.addEventListener("create-overlayer", (e2) => e2.detail.attach(this.#createOverlayer(e2.detail)));
      this.renderer.open(book);
      this.#root.append(this.renderer);
      if (book.sections.some((section) => section.mediaOverlay)) {
        const activeClass = book.media.activeClass;
        const playbackActiveClass = book.media.playbackActiveClass;
        this.mediaOverlay = book.getMediaOverlay();
        let lastActive;
        this.mediaOverlay.addEventListener("highlight", (e2) => {
          const resolved = this.resolveNavigation(e2.detail.text);
          this.renderer.goTo(resolved).then(() => {
            const { doc } = this.renderer.getContents().find((x2) => x2.index = resolved.index);
            const el = resolved.anchor(doc);
            el.classList.add(activeClass);
            if (playbackActiveClass) el.ownerDocument.documentElement.classList.add(playbackActiveClass);
            lastActive = new WeakRef(el);
          });
        });
        this.mediaOverlay.addEventListener("unhighlight", () => {
          const el = lastActive?.deref();
          if (el) {
            el.classList.remove(activeClass);
            if (playbackActiveClass) el.ownerDocument.documentElement.classList.remove(playbackActiveClass);
          }
        });
      }
    }
    close() {
      this.renderer?.destroy();
      this.renderer?.remove();
      this.#sectionProgress = null;
      this.#tocProgress = null;
      this.#pageProgress = null;
      this.#searchResults = /* @__PURE__ */ new Map();
      this.lastLocation = null;
      this.history.clear();
      this.tts = null;
      this.mediaOverlay = null;
    }
    goToTextStart() {
      return this.goTo(this.book.landmarks?.find((m2) => m2.type.includes("bodymatter") || m2.type.includes("text"))?.href ?? this.book.sections.findIndex((s2) => s2.linear !== "no"));
    }
    async init({ lastLocation, showTextStart }) {
      const resolved = lastLocation ? this.resolveNavigation(lastLocation) : null;
      if (resolved) {
        await this.renderer.goTo(resolved);
        this.history.pushState(lastLocation);
      } else if (showTextStart) await this.goToTextStart();
      else {
        this.history.pushState(0);
        await this.next();
      }
    }
    #emit(name, detail, cancelable) {
      return this.dispatchEvent(new CustomEvent(name, { detail, cancelable }));
    }
    #onRelocate({ reason, range, index, fraction, size }) {
      const progress = this.#sectionProgress?.getProgress(index, fraction, size) ?? {};
      const tocItem = this.#tocProgress?.getProgress(index, range);
      const pageItem = this.#pageProgress?.getProgress(index, range);
      const cfi = this.getCFI(index, range);
      this.lastLocation = { ...progress, tocItem, pageItem, cfi, range };
      if (reason === "snap" || reason === "page" || reason === "scroll")
        this.history.replaceState(cfi);
      this.#emit("relocate", this.lastLocation);
    }
    #onLoad({ doc, index }) {
      doc.documentElement.lang ||= this.language.canonical ?? "";
      if (!this.language.isCJK)
        doc.documentElement.dir ||= this.language.direction ?? "";
      this.#handleLinks(doc, index);
      this.#cursorAutohider.cloneFor(doc.documentElement);
      this.#emit("load", { doc, index });
    }
    #handleLinks(doc, index) {
      const { book } = this;
      const section = book.sections[index];
      doc.addEventListener("click", (e2) => {
        const a2 = e2.target.closest("a[href]");
        if (!a2) return;
        e2.preventDefault();
        const href_ = a2.getAttribute("href");
        const href = section?.resolveHref?.(href_) ?? href_;
        if (book?.isExternal?.(href))
          Promise.resolve(this.#emit("external-link", { a: a2, href_ }, true)).then((x2) => x2 ? globalThis.open(href_, "_blank") : null).catch((e3) => console.error(e3));
        else Promise.resolve(this.#emit("link", { a: a2, href }, true)).then((x2) => x2 ? this.goTo(href) : null).catch((e3) => console.error(e3));
      });
    }
    async addAnnotation(annotation, remove) {
      const { value } = annotation;
      if (value.startsWith(SEARCH_PREFIX)) {
        const cfi = value.replace(SEARCH_PREFIX, "");
        const { index: index2, anchor: anchor2 } = await this.resolveNavigation(cfi);
        const obj2 = this.#getOverlayer(index2);
        if (obj2) {
          const { overlayer, doc } = obj2;
          if (remove) {
            overlayer.remove(value);
            return;
          }
          const range = doc ? anchor2(doc) : anchor2;
          overlayer.add(value, range, this.#searchDraw, this.#searchDrawOptions);
        }
        return;
      }
      const { index, anchor } = await this.resolveNavigation(value);
      const obj = this.#getOverlayer(index);
      if (obj) {
        const { overlayer, doc } = obj;
        overlayer.remove(value);
        if (!remove) {
          const range = doc ? anchor(doc) : anchor;
          const draw = (func, opts) => overlayer.add(value, range, func, opts);
          this.#emit("draw-annotation", { draw, annotation, doc, range });
        }
      }
      const label = this.#tocProgress.getProgress(index)?.label ?? "";
      return { index, label };
    }
    deleteAnnotation(annotation) {
      return this.addAnnotation(annotation, true);
    }
    #getOverlayer(index) {
      return this.renderer.getContents().find((x2) => x2.index === index && x2.overlayer);
    }
    #createOverlayer({ doc, index }) {
      const overlayer = new Overlayer();
      doc.addEventListener("click", (e2) => {
        const [value, range] = overlayer.hitTest(e2);
        if (value && !value.startsWith(SEARCH_PREFIX)) {
          this.#emit("show-annotation", { value, index, range });
        }
      }, false);
      const list = this.#searchResults.get(index);
      if (list) for (const item of list) this.addAnnotation(item);
      this.#emit("create-overlay", { index });
      return overlayer;
    }
    async showAnnotation(annotation) {
      const { value } = annotation;
      const resolved = await this.goTo(value);
      if (resolved) {
        const { index, anchor } = resolved;
        const { doc } = this.#getOverlayer(index);
        const range = anchor(doc);
        this.#emit("show-annotation", { value, index, range });
      }
    }
    getCFI(index, range) {
      const baseCFI = this.book.sections[index].cfi ?? fake.fromIndex(index);
      if (!range) return baseCFI;
      return joinIndir(baseCFI, fromRange(range));
    }
    resolveCFI(cfi) {
      if (this.book.resolveCFI)
        return this.book.resolveCFI(cfi);
      else {
        const parts = parse(cfi);
        const index = fake.toIndex((parts.parent ?? parts).shift());
        const anchor = (doc) => toRange(doc, parts);
        return { index, anchor };
      }
    }
    resolveNavigation(target) {
      try {
        if (typeof target === "number") return { index: target };
        if (typeof target.fraction === "number") {
          const [index, anchor] = this.#sectionProgress.getSection(target.fraction);
          return { index, anchor };
        }
        if (isCFI.test(target)) return this.resolveCFI(target);
        return this.book.resolveHref(target);
      } catch (e2) {
        console.error(e2);
        console.error(`Could not resolve target ${target}`);
      }
    }
    async goTo(target) {
      const resolved = this.resolveNavigation(target);
      try {
        await this.renderer.goTo(resolved);
        this.history.pushState(target);
        return resolved;
      } catch (e2) {
        console.error(e2);
        console.error(`Could not go to ${target}`);
      }
    }
    async goToFraction(frac) {
      const [index, anchor] = this.#sectionProgress.getSection(frac);
      await this.renderer.goTo({ index, anchor });
      this.history.pushState({ fraction: frac });
    }
    async select(target) {
      try {
        const obj = await this.resolveNavigation(target);
        await this.renderer.goTo({ ...obj, select: true });
        this.history.pushState(target);
      } catch (e2) {
        console.error(e2);
        console.error(`Could not go to ${target}`);
      }
    }
    deselect() {
      for (const { doc } of this.renderer.getContents())
        doc.defaultView.getSelection().removeAllRanges();
    }
    getSectionFractions() {
      return (this.#sectionProgress?.sectionFractions ?? []).map((x2) => x2 + Number.EPSILON);
    }
    getProgressOf(index, range) {
      const tocItem = this.#tocProgress?.getProgress(index, range);
      const pageItem = this.#pageProgress?.getProgress(index, range);
      return { tocItem, pageItem };
    }
    async getTOCItemOf(target) {
      try {
        const { index, anchor } = await this.resolveNavigation(target);
        const doc = await this.book.sections[index].createDocument();
        const frag = anchor(doc);
        const isRange = frag instanceof Range;
        const range = isRange ? frag : doc.createRange();
        if (!isRange) range.selectNodeContents(frag);
        return this.#tocProgress.getProgress(index, range);
      } catch (e2) {
        console.error(e2);
        console.error(`Could not get ${target}`);
      }
    }
    async prev(distance) {
      await this.renderer.prev(distance);
    }
    async next(distance) {
      await this.renderer.next(distance);
    }
    goLeft() {
      return this.book.dir === "rtl" ? this.next() : this.prev();
    }
    goRight() {
      return this.book.dir === "rtl" ? this.prev() : this.next();
    }
    async *#searchSection(matcher, query, index) {
      const doc = await this.book.sections[index].createDocument();
      for (const { range, excerpt } of matcher(doc, query))
        yield { cfi: this.getCFI(index, range), excerpt };
    }
    async *#searchBook(matcher, query) {
      const { sections } = this.book;
      for (const [index, { createDocument }] of sections.entries()) {
        if (!createDocument) continue;
        const doc = await createDocument();
        const subitems = Array.from(matcher(doc, query), ({ range, excerpt }) => ({ cfi: this.getCFI(index, range), excerpt }));
        const progress = (index + 1) / sections.length;
        yield { progress };
        if (subitems.length) yield { index, subitems };
      }
    }
    async *search(opts) {
      this.clearSearch();
      this.#searchDraw = opts.draw ?? Overlayer.outline;
      this.#searchDrawOptions = opts.drawOptions;
      const { searchMatcher: searchMatcher2 } = await Promise.resolve().then(() => (init_search(), search_exports));
      const { query, index } = opts;
      const matcher = searchMatcher2(
        textWalker,
        { defaultLocale: this.language, ...opts }
      );
      const iter = index != null ? this.#searchSection(matcher, query, index) : this.#searchBook(matcher, query);
      const list = [];
      this.#searchResults.set(index, list);
      for await (const result of iter) {
        if (result.subitems) {
          const list2 = result.subitems.map(({ cfi }) => ({ value: SEARCH_PREFIX + cfi }));
          this.#searchResults.set(result.index, list2);
          for (const item of list2) this.addAnnotation(item);
          yield {
            label: this.#tocProgress.getProgress(result.index)?.label ?? "",
            subitems: result.subitems
          };
        } else {
          if (result.cfi) {
            const item = { value: SEARCH_PREFIX + result.cfi };
            list.push(item);
            this.addAnnotation(item);
          }
          yield result;
        }
      }
      yield "done";
    }
    clearSearch() {
      for (const list of this.#searchResults.values())
        for (const item of list) this.deleteAnnotation(item);
      this.#searchResults.clear();
    }
    async initTTS(granularity = "word", highlight) {
      const doc = this.renderer.getContents()[0].doc;
      if (this.tts && this.tts.doc === doc) return;
      const { TTS: TTS2 } = await Promise.resolve().then(() => (init_vazio(), vazio_exports));
      this.tts = new TTS2(doc, textWalker, highlight || ((range) => this.renderer.scrollToAnchor(range, true)), granularity);
    }
    startMediaOverlay() {
      const { index } = this.renderer.getContents()[0];
      return this.mediaOverlay.start(index);
    }
  };
  customElements.define("foliate-view", View2);

  // entrada.js
  init_zip();
  var juntar = (it2, f2, r2, p2) => {
    let i2 = 0;
    for (const x2 of it2) p2(r2, f2(x2, i2++), x2);
    return r2;
  };
  Object.groupBy ??= (it2, f2) => juntar(it2, f2, /* @__PURE__ */ Object.create(null), (r2, k2, x2) => (r2[k2] ??= []).push(x2));
  Map.groupBy ??= (it2, f2) => juntar(it2, f2, /* @__PURE__ */ new Map(), (r2, k2, x2) => r2.has(k2) ? r2.get(k2).push(x2) : r2.set(k2, [x2]));
  async function abrirZip(blob) {
    w({ useWebWorkers: false });
    const itens = (await new Et(new Ge(blob)).getEntries()).filter((e2) => !e2.directory);
    return itens.map((e2) => ({ nome: e2.filename, tam: e2.uncompressedSize, segredo: e2.encrypted, blob: (t2) => e2.getData(new Je(t2)), texto: () => e2.getData(new Qe()) }));
  }
  return __toCommonJS(entrada_exports);
})();
