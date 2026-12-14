/*
 * Job Hunt Life: the resume and cover letter makers.
 *
 * Builds a resume or a letter from the person's own details, as
 *   - an HTML preview for the screen,
 *   - a PDF (written here by hand: plain text with the PDF's built-in fonts, no library), and
 *   - a Word file (.docx, which is a zip of XML; zipped with JSZip, which ships with the app).
 * Nothing here touches the network. Works in the browser and in Node (for the tests).
 */
(function (root) {
  "use strict";

  // ---- Fonts -------------------------------------------------------------------------------------------
  // The PDF uses the standard fonts every PDF reader has (Helvetica and Times), so nothing is embedded and
  // nothing is downloaded. Widths are the fonts' own metrics, in 1/1000 of the font size, for characters 32-126.
  var W = {
    "Helvetica": [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
    "Helvetica-Bold": [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
    "Times-Roman": [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541],
    "Times-Bold": [250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520],
  };
  // WinAnsi bytes for the characters outside plain ASCII that people type most.
  var WINANSI = {
    "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93,
    "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99,
  };
  var EXTRA_WIDTH = { 0x80: 556, 0x82: 222, 0x84: 333, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0x99: 1000 };

  // Letters with no accent mark to drop, folded to the closest plain letters.
  var FOLD = {
    "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ı": "i", "ħ": "h", "Ħ": "H", "ŧ": "t", "Ŧ": "T", "œ": "oe", "Œ": "OE",
    "\u2010": "-", "\u2011": "-", "\u2212": "-", "\u2009": " ", "\u202f": " ", "\u2007": " ", "\u201b": "'", "\u2032": "'",
  };

  /**
   * The text as the PDF's fonts can show it: one character per letter, each one plain ASCII, Latin-1 or a WinAnsi
   * extra. Accents typed as a separate mark are joined to their letter, letters outside Latin-1 lose their accent
   * (Ł to L), invisible joiners are dropped, and anything else (an emoji, another alphabet) becomes one "?".
   */
  function pdfText(text) {
    var s = String(text === undefined || text === null ? "" : text);
    if (s.normalize) s = s.normalize("NFC");
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        var c2 = s.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) i++;
        out += "?";
        continue;
      }
      if (WINANSI[ch] !== undefined || c === 9 || c === 10 || c === 13 || (c >= 32 && c <= 126) || (c >= 0xa0 && c <= 0xff)) { out += ch; continue; }
      // Leftover accent marks, zero-width spaces and joiners, emoji style marks: nothing to draw.
      if ((c >= 0x300 && c <= 0x36f) || (c >= 0x200b && c <= 0x200f) || (c >= 0xfe00 && c <= 0xfe0f) || c === 0x2060 || c === 0xfeff) continue;
      if (FOLD[ch]) { out += FOLD[ch]; continue; }
      var base = s.normalize ? ch.normalize("NFD").charAt(0) : ch;
      var bc = base.charCodeAt(0);
      if ((bc >= 32 && bc <= 126) || (bc >= 0xa0 && bc <= 0xff)) { out += base; continue; }
      out += "?";
    }
    return out;
  }

  /** One character as a WinAnsi byte. Latin-1 letters keep their byte; anything else becomes "?". */
  function ansiByte(ch) {
    if (WINANSI[ch] !== undefined) return WINANSI[ch];
    var c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) return c;
    if (c >= 0xa0 && c <= 0xff) return c;
    if (ch === "\t") return 32;
    return 63; // "?"
  }

  function charWidth(font, b) {
    if (b >= 32 && b <= 126) return W[font][b - 32];
    if (EXTRA_WIDTH[b]) return font.indexOf("Times") === 0 ? Math.round(EXTRA_WIDTH[b] * 0.9) : EXTRA_WIDTH[b];
    if (b >= 0xc0) {
      // Accented letters are as wide as the plain letter.
      var base = String.fromCharCode(b).normalize("NFD").charAt(0);
      var bc = base.charCodeAt(0);
      if (bc >= 32 && bc <= 126) return W[font][bc - 32];
    }
    return 556;
  }

  function textWidth(text, font, size) {
    text = pdfText(text);
    var w = 0;
    for (var i = 0; i < text.length; i++) w += charWidth(font, ansiByte(text.charAt(i)));
    return (w * size) / 1000;
  }

  /** Splits text into lines no wider than `width` points. Keeps the person's own line breaks. */
  function wrap(text, font, size, width) {
    var out = [];
    pdfText(text).split(/\r\n?|\n/).forEach(function (para) {
      var words = para.split(/ +/);
      var line = "";
      words.forEach(function (word) {
        var tryLine = line ? line + " " + word : word;
        if (!line || textWidth(tryLine, font, size) <= width) {
          line = tryLine;
        } else {
          out.push(line);
          line = word;
        }
        // A single word longer than the line (a web address, a pasted code) is cut where it must be, wherever it
        // falls in the paragraph. Widths are added up once per piece, so a very long word can't freeze the phone.
        while (line.length > 1 && textWidth(line, font, size) > width) {
          var cut = 0, w = 0;
          while (cut < line.length) {
            var cw = (charWidth(font, ansiByte(line.charAt(cut))) * size) / 1000;
            if (cut > 0 && w + cw > width) break;
            w += cw;
            cut++;
          }
          out.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      });
      out.push(line);
    });
    return out;
  }

  // ---- Templates -----------------------------------------------------------------------------------------
  var TEMPLATES = {
    clear: { id: "clear", name: "Clear", about: "Clean and modern. Easy to read on a phone or on paper.", font: "Helvetica", bold: "Helvetica-Bold", word: "Arial", size: 11, nameSize: 22, head: 12, center: false, upper: true, gap: 1 },
    classic: { id: "classic", name: "Classic", about: "Traditional serif look, centered name. Good for offices.", font: "Times-Roman", bold: "Times-Bold", word: "Times New Roman", size: 11.5, nameSize: 20, head: 12, center: true, upper: true, gap: 1 },
    compact: { id: "compact", name: "Compact", about: "Smaller text and less space, so a long history fits on one page.", font: "Helvetica", bold: "Helvetica-Bold", word: "Arial", size: 10, nameSize: 18, head: 10.5, center: false, upper: true, gap: 0.6 },
  };

  /** A look by its id; anything else (an old or hand-edited backup) gets the Clear look. */
  function template(id) {
    return Object.prototype.hasOwnProperty.call(TEMPLATES, id) ? TEMPLATES[id] : TEMPLATES.clear;
  }

  function clean(s) { return String(s === undefined || s === null ? "" : s).trim(); }
  function lines(s) { return String(s || "").split(/\r?\n/).map(clean).filter(Boolean); }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  /** "2024-03" -> "Mar 2024". Plain years and free text are kept as typed. */
  function monthText(v) {
    var s = clean(v);
    var m = /^(\d{4})-(\d{2})$/.exec(s);
    if (m && +m[2] >= 1 && +m[2] <= 12) return MONTHS[+m[2] - 1] + " " + m[1];
    return s;
  }
  function spanText(job) {
    var a = monthText(job.start);
    var b = job.current ? "Now" : monthText(job.end);
    if (a && b) return a + " – " + b;
    return a || b;
  }

  /**
   * The resume as a list of blocks, the one layout every output follows:
   *   name, contact, heading, para, bullet, entry (bold left + right text), sub (soft line under an entry), space
   */
  function resumeBlocks(p) {
    p = p || {};
    var out = [];
    out.push({ t: "name", text: clean(p.name) || "Your Name" });
    var contact = [clean(p.city), clean(p.phone), clean(p.email)].filter(Boolean).join("  •  ");
    if (contact) out.push({ t: "contact", text: contact });
    if (clean(p.headline)) out.push({ t: "contact", text: clean(p.headline) });

    if (clean(p.summary)) {
      out.push({ t: "heading", text: "Summary" });
      out.push({ t: "para", text: clean(p.summary) });
    }
    var jobs = (p.jobs || []).filter(function (j) { return clean(j.title) || clean(j.employer); });
    if (jobs.length) {
      out.push({ t: "heading", text: "Work Experience" });
      jobs.forEach(function (j, i) {
        if (i) out.push({ t: "space" });
        out.push({ t: "entry", text: [clean(j.title), clean(j.employer)].filter(Boolean).join(", "), right: spanText(j) });
        if (clean(j.city)) out.push({ t: "sub", text: clean(j.city) });
        lines(j.duties).forEach(function (d) { out.push({ t: "bullet", text: d }); });
      });
    }
    var skills = (p.skills || []).map(clean).filter(Boolean);
    if (skills.length) {
      out.push({ t: "heading", text: "Skills" });
      out.push({ t: "para", text: skills.join("  •  ") });
    }
    var certs = (p.certs || []).map(clean).filter(Boolean);
    if (certs.length) {
      out.push({ t: "heading", text: "Certificates and Licenses" });
      certs.forEach(function (c) { out.push({ t: "bullet", text: c }); });
    }
    var edu = (p.education || []).filter(function (e) { return clean(e.school) || clean(e.what); });
    if (edu.length) {
      out.push({ t: "heading", text: "Education" });
      edu.forEach(function (e) {
        out.push({ t: "entry", text: [clean(e.what), clean(e.school)].filter(Boolean).join(", "), right: clean(e.year) });
      });
    }
    var vol = (p.volunteer || []).filter(function (v) { return clean(v.what); });
    if (vol.length) {
      out.push({ t: "heading", text: "Volunteer and Other Experience" });
      vol.forEach(function (v) {
        out.push({ t: "entry", text: clean(v.what), right: clean(v.when) });
        lines(v.duties).forEach(function (d) { out.push({ t: "bullet", text: d }); });
      });
    }
    if (clean(p.languages)) {
      out.push({ t: "heading", text: "Languages" });
      out.push({ t: "para", text: clean(p.languages) });
    }
    var refs = clean(p.references);
    if (refs) {
      out.push({ t: "heading", text: "References" });
      out.push({ t: "para", text: refs });
    }
    return out;
  }

  /** A cover letter as blocks: the person's details, the date, who it's to, then the letter's own words. */
  function letterBlocks(profile, letter) {
    profile = profile || {};
    letter = letter || {};
    var out = [];
    out.push({ t: "name", text: clean(profile.name) || "Your Name" });
    var contact = [clean(profile.city), clean(profile.phone), clean(profile.email)].filter(Boolean).join("  •  ");
    if (contact) out.push({ t: "contact", text: contact });
    out.push({ t: "space" });
    out.push({ t: "space" });
    if (clean(letter.date)) out.push({ t: "para", text: clean(letter.date) });
    out.push({ t: "space" });
    var to = [clean(letter.to), clean(letter.company)].filter(Boolean);
    to.forEach(function (x) { out.push({ t: "line", text: x }); });
    if (to.length) out.push({ t: "space" });
    String(letter.body || "").split(/\n\s*\n/).map(clean).filter(Boolean).forEach(function (para, i) {
      if (i) out.push({ t: "space" });
      out.push({ t: "para", text: para });
    });
    return out;
  }

  // ---- HTML preview --------------------------------------------------------------------------------------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toHtml(blocks, templateId) {
    var t = template(templateId);
    var serif = t.font.indexOf("Times") === 0;
    var html = '<div class="paper ' + t.id + '" style="font-family:' + (serif ? "'Times New Roman',Times,serif" : "Helvetica,Arial,sans-serif") + ";font-size:" + t.size + 'pt">';
    blocks.forEach(function (b) {
      var c = t.center && (b.t === "name" || b.t === "contact" || b.t === "heading") ? ' style="text-align:center"' : "";
      if (b.t === "name") html += '<div class="p-name"' + c + ' style="font-size:' + t.nameSize + "pt" + (t.center ? ";text-align:center" : "") + '">' + esc(b.text) + "</div>";
      else if (b.t === "contact") html += '<div class="p-contact"' + c + ">" + esc(b.text) + "</div>";
      else if (b.t === "heading") html += '<div class="p-head"' + c + ' style="font-size:' + t.head + "pt" + (t.center ? ";text-align:center" : "") + '">' + esc(t.upper ? b.text.toUpperCase() : b.text) + "</div>";
      else if (b.t === "para") html += '<p class="p-para">' + esc(b.text) + "</p>";
      else if (b.t === "line") html += '<div class="p-line">' + esc(b.text) + "</div>";
      else if (b.t === "bullet") html += '<div class="p-bullet">•&nbsp; ' + esc(b.text) + "</div>";
      else if (b.t === "entry") html += '<div class="p-entry"><b>' + esc(b.text) + "</b><span>" + esc(b.right || "") + "</span></div>";
      else if (b.t === "sub") html += '<div class="p-sub">' + esc(b.text) + "</div>";
      else if (b.t === "space") html += '<div class="p-space"></div>';
    });
    return html + "</div>";
  }

  // ---- PDF -----------------------------------------------------------------------------------------------
  var PAGE_W = 612, PAGE_H = 792, MARGIN = 54; // US Letter, 3/4 inch margins

  function pdfString(text) {
    var s = "";
    text = pdfText(text);
    for (var i = 0; i < text.length; i++) {
      var b = ansiByte(text.charAt(i));
      if (b === 40 || b === 41 || b === 92) s += "\\" + String.fromCharCode(b);
      else if (b < 32 || b > 126) s += "\\" + ("00" + b.toString(8)).slice(-3);
      else s += String.fromCharCode(b);
    }
    return "(" + s + ")";
  }

  /** Lays the blocks out on pages. Returns the content stream of each page. */
  function layout(blocks, templateId) {
    var t = template(templateId);
    var width = PAGE_W - MARGIN * 2;
    var pages = [];
    var ops = [];
    var y = PAGE_H - MARGIN;
    function newPage() {
      if (ops.length) pages.push(ops.join("\n"));
      ops = [];
      y = PAGE_H - MARGIN;
    }
    function room(h) { if (y - h < MARGIN) newPage(); }
    function text(x, str, font, size) {
      ops.push("BT /" + (font === t.bold ? "F2" : "F1") + " " + size + " Tf " + x.toFixed(2) + " " + y.toFixed(2) + " Td " + pdfString(str) + " Tj ET");
    }
    function centerX(str, font, size) { return MARGIN + (width - textWidth(str, font, size)) / 2; }
    var lead = t.size * 1.35;
    blocks.forEach(function (b, idx) {
      if (b.t === "name") {
        room(t.nameSize * 1.3);
        y -= t.nameSize;
        text(t.center ? centerX(b.text, t.bold, t.nameSize) : MARGIN, b.text, t.bold, t.nameSize);
        y -= t.nameSize * 0.35;
      } else if (b.t === "contact") {
        wrap(b.text, t.font, t.size, width).forEach(function (ln) {
          room(lead);
          y -= lead;
          text(t.center ? centerX(ln, t.font, t.size) : MARGIN, ln, t.font, t.size);
        });
      } else if (b.t === "heading") {
        var label = t.upper ? b.text.toUpperCase() : b.text;
        // Keep a heading with at least two lines of what follows it.
        room(t.head * 1.6 + lead * 2 + 8 * t.gap);
        y -= 10 * t.gap + t.head;
        text(t.center ? centerX(label, t.bold, t.head) : MARGIN, label, t.bold, t.head);
        y -= 4;
        ops.push("0.6 w " + MARGIN + " " + y.toFixed(2) + " m " + (PAGE_W - MARGIN) + " " + y.toFixed(2) + " l S");
        y -= 2 * t.gap;
      } else if (b.t === "para" || b.t === "line") {
        wrap(b.text, t.font, t.size, width).forEach(function (ln) {
          room(lead);
          y -= lead;
          text(MARGIN, ln, t.font, t.size);
        });
      } else if (b.t === "bullet") {
        var indent = t.size * 1.2;
        wrap(b.text, t.font, t.size, width - indent).forEach(function (ln, i) {
          room(lead);
          y -= lead;
          if (i === 0) text(MARGIN + 2, "•", t.font, t.size);
          text(MARGIN + indent, ln, t.font, t.size);
        });
      } else if (b.t === "entry") {
        var right = b.right || "";
        var rw = right ? textWidth(right, t.font, t.size) + 12 : 0;
        var next = blocks[idx + 1];
        room(lead * (next && next.t === "bullet" ? 2 : 1));
        wrap(b.text, t.bold, t.size, width - rw).forEach(function (ln, i) {
          room(lead);
          y -= lead;
          text(MARGIN, ln, t.bold, t.size);
          if (i === 0 && right) text(PAGE_W - MARGIN - textWidth(right, t.font, t.size), right, t.font, t.size);
        });
      } else if (b.t === "sub") {
        room(lead);
        y -= lead;
        text(MARGIN, b.text, t.font, t.size);
      } else if (b.t === "space") {
        y -= lead * 0.5 * t.gap;
      }
    });
    newPage();
    return pages;
  }

  /** The finished PDF file, as bytes. */
  function toPdf(blocks, templateId, title) {
    var t = template(templateId);
    var pages = layout(blocks, templateId);
    var objs = [];
    // 1 catalog, 2 pages, 3 regular font, 4 bold font, 5 info, then a page and its content for each page.
    var kids = pages.map(function (_, i) { return (6 + i * 2) + " 0 R"; });
    objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objs[2] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>";
    objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /" + t.font + " /Encoding /WinAnsiEncoding >>";
    objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /" + t.bold + " /Encoding /WinAnsiEncoding >>";
    objs[5] = "<< /Title " + pdfString(title || "Resume") + " /Producer (Job Hunt Life) >>";
    pages.forEach(function (stream, i) {
      var pageObj = 6 + i * 2;
      objs[pageObj] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (pageObj + 1) + " 0 R >>";
      objs[pageObj + 1] = "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream";
    });
    var out = "%PDF-1.4\n%âãÏÓ\n";
    var offsets = [];
    for (var n = 1; n < objs.length; n++) {
      offsets[n] = out.length;
      out += n + " 0 obj\n" + objs[n] + "\nendobj\n";
    }
    var xref = out.length;
    out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
    for (var k = 1; k < objs.length; k++) out += ("0000000000" + offsets[k]).slice(-10) + " 00000 n \n";
    out += "trailer\n<< /Size " + objs.length + " /Root 1 0 R /Info 5 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    // Every character above is a single byte (text was escaped to octal), so this is the file as written.
    var bytes = new Uint8Array(out.length);
    for (var j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 0xff;
    return bytes;
  }

  // ---- Word (.docx) --------------------------------------------------------------------------------------
  function xml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; })
      // Characters XML 1.0 doesn't allow (control characters, U+FFFE and U+FFFF, half of an emoji's surrogate pair):
      // any of them makes Word say the file is damaged.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
      .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, "$1");
  }
  function run(text, o) {
    o = o || {};
    var rpr = (o.bold ? "<w:b/>" : "") + (o.size ? '<w:sz w:val="' + Math.round(o.size * 2) + '"/><w:szCs w:val="' + Math.round(o.size * 2) + '"/>' : "") + (o.color ? '<w:color w:val="' + o.color + '"/>' : "");
    // The person's own line breaks (a letter's "Sincerely," and name) stay line breaks in Word, as on the PDF.
    var parts = String(text).split(/\r\n?|\n/).map(function (part) { return '<w:t xml:space="preserve">' + xml(part) + "</w:t>"; });
    return "<w:r>" + (rpr ? "<w:rPr>" + rpr + "</w:rPr>" : "") + parts.join("<w:br/>") + "</w:r>";
  }
  function para(runs, o) {
    o = o || {};
    var ppr = "";
    if (o.center) ppr += '<w:jc w:val="center"/>';
    if (o.rule) ppr += '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="333333"/></w:pBdr>';
    if (o.tabRight) ppr += '<w:tabs><w:tab w:val="right" w:pos="10080"/></w:tabs>';
    if (o.indent) ppr += '<w:ind w:left="360" w:hanging="240"/>';
    ppr += '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after === undefined ? 40 : o.after) + '"/>';
    return "<w:p><w:pPr>" + ppr + "</w:pPr>" + runs + "</w:p>";
  }

  function docxBody(blocks, templateId) {
    var t = template(templateId);
    var gap = Math.round(160 * t.gap);
    return blocks.map(function (b) {
      if (b.t === "name") return para(run(b.text, { bold: true, size: t.nameSize }), { center: t.center, after: 60 });
      if (b.t === "contact") return para(run(b.text, { size: t.size }), { center: t.center, after: 20 });
      if (b.t === "heading") return para(run(t.upper ? b.text.toUpperCase() : b.text, { bold: true, size: t.head }), { center: t.center, rule: true, before: gap, after: 80 });
      if (b.t === "para") return para(run(b.text, { size: t.size }), { after: 80 });
      if (b.t === "line") return para(run(b.text, { size: t.size }), { after: 0 });
      if (b.t === "bullet") return para(run("•\t", { size: t.size }) + run(b.text, { size: t.size }), { indent: true, after: 20 });
      if (b.t === "entry") return para(run(b.text, { bold: true, size: t.size }) + (b.right ? "<w:r><w:tab/></w:r>" + run(b.right, { size: t.size }) : ""), { tabRight: true, before: 40, after: 20 });
      if (b.t === "sub") return para(run(b.text, { size: t.size, color: "555555" }), { after: 20 });
      if (b.t === "space") return para("", { after: 0 });
      return "";
    }).join("");
  }

  function docxFiles(blocks, templateId, title) {
    var t = template(templateId);
    var font = t.word;
    return {
      "[Content_Types].xml":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        "</Types>",
      "_rels/.rels":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        "</Relationships>",
      "word/_rels/document.xml.rels":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        "</Relationships>",
      "docProps/core.xml":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
        "<dc:title>" + xml(title || "Resume") + "</dc:title><dc:creator>Job Hunt Life</dc:creator></cp:coreProperties>",
      "word/styles.xml":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:cs="' + font + '"/>' +
        '<w:sz w:val="' + Math.round(t.size * 2) + '"/></w:rPr></w:rPrDefault>' +
        '<w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
        "</w:styles>",
      "word/document.xml":
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        docxBody(blocks, templateId) +
        '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>' +
        "</w:body></w:document>",
    };
  }

  /** The Word file as a Blob (browser) or Uint8Array (Node), through JSZip. */
  function toDocx(JSZip, blocks, templateId, title, type) {
    var zip = new JSZip();
    var files = docxFiles(blocks, templateId, title);
    Object.keys(files).forEach(function (name) { zip.file(name, files[name], { createFolders: false }); });
    return zip.generateAsync({
      type: type || "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      compression: "DEFLATE",
    });
  }

  var api = {
    TEMPLATES: TEMPLATES,
    resumeBlocks: resumeBlocks,
    letterBlocks: letterBlocks,
    toHtml: toHtml,
    toPdf: toPdf,
    toDocx: toDocx,
    docxFiles: docxFiles,
    wrap: wrap,
    textWidth: textWidth,
    monthText: monthText,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JobDocs = api;
})(typeof window !== "undefined" ? window : this);
