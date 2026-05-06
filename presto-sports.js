(function attachPrestoSportsImport(global) {
  "use strict";

  function detectVariant(headers) {
    const lower = headers.map((h) => String(h || "").trim().toLowerCase());
    const has = (col) => lower.includes(col);
    if (has("era") && has("whip")) return "pitching";
    if (has("tc") && has("f%")) return "fielding";
    if (has("tb") && has("sb") && !has("ab")) return "baserunning";
    if (has("ab") && (has("avg") || has("obp"))) return "hitting";
    return null;
  }

  function isCsvHeader(headers, deps = {}) {
    const trimmed = headers.map((h) => String(h || "").trim());
    const rowHasHeaders = deps.rowHasHeaders || function fallbackRowHasHeaders(row, required) {
      const set = new Set(row.map((item) => String(item || "").trim().toLowerCase()));
      return required.every((item) => set.has(String(item || "").trim().toLowerCase()));
    };
    return rowHasHeaders(trimmed, ["#", "Name"]) && Boolean(detectVariant(trimmed));
  }

  function splitName(value) {
    const collapsed = String(value || "").replace(/\s+/g, " ").trim();
    if (!collapsed) return { first: "", last: "" };
    if (collapsed.includes(",")) {
      const parts = collapsed.split(",");
      const last = parts.shift();
      return {
        first: parts.join(",").trim(),
        last: String(last || "").trim()
      };
    }
    const idx = collapsed.indexOf(" ");
    if (idx < 0) return { first: "", last: collapsed };
    return { first: collapsed.slice(0, idx).trim(), last: collapsed.slice(idx + 1).trim() };
  }

  function isSupportedRosterFilename(filename) {
    const lower = String(filename || "").toLowerCase();
    return lower.endsWith(".trx") || lower.endsWith(".trx.txt") || lower.endsWith(".txt");
  }

  function required(name, deps) {
    if (!deps || typeof deps[name] !== "function") {
      throw new Error(`PrestoSports import dependency missing: ${name}`);
    }
    return deps[name];
  }

  const variantStatKeys = {
    hitting: ["GP", "PA", "AB", "H", "2B", "3B", "HR", "RBI", "BB", "SO", "HBP", "SF", "SH", "XBH", "HDP", "GO", "FO", "GO_FO"],
    baserunning: ["R", "TB", "SB", "CS"],
    pitching: ["ERA", "W", "L", "P_GP", "GS", "IP", "P_H", "P_R", "P_ER", "P_BB", "P_SO", "P_K9", "P_HR", "P_2B", "P_3B", "WHIP", "BF", "P_WP", "P_HBP", "P_AB", "CG", "SHO", "SV", "SFA", "SHA"],
    fielding: ["TC", "PO", "A", "E", "F_PCT", "DP", "SBA", "RCS", "RCS_PCT", "PB", "CI"]
  };

  function statKeysForVariant(variant) {
    return [...(variantStatKeys[variant] || [])];
  }

  function statMaps(deps) {
    const toNumber = required("toNumber", deps);
    const valueFrom = required("valueFrom", deps);
    const valueFromFirst = required("valueFromFirst", deps);
    return {
      hitting: (row, headers) => ({
        GP: toNumber(valueFrom(row, headers, "gp")),
        PA: toNumber(valueFrom(row, headers, "pa")),
        AB: toNumber(valueFrom(row, headers, "ab")),
        H: toNumber(valueFrom(row, headers, "h")),
        "2B": toNumber(valueFrom(row, headers, "2b")),
        "3B": toNumber(valueFrom(row, headers, "3b")),
        HR: toNumber(valueFrom(row, headers, "hr")),
        RBI: toNumber(valueFrom(row, headers, "rbi")),
        BB: toNumber(valueFrom(row, headers, "bb")),
        SO: toNumber(valueFrom(row, headers, "k")),
        HBP: toNumber(valueFrom(row, headers, "hbp")),
        SF: toNumber(valueFrom(row, headers, "sf")),
        SH: toNumber(valueFrom(row, headers, "sh")),
        XBH: toNumber(valueFrom(row, headers, "xbh")),
        HDP: toNumber(valueFrom(row, headers, "hdp")),
        GO: toNumber(valueFrom(row, headers, "go")),
        FO: toNumber(valueFrom(row, headers, "fo")),
        GO_FO: toNumber(valueFrom(row, headers, "go/fo"))
      }),
      baserunning: (row, headers) => ({
        R: toNumber(valueFrom(row, headers, "r")),
        TB: toNumber(valueFrom(row, headers, "tb")),
        SB: toNumber(valueFrom(row, headers, "sb")),
        CS: toNumber(valueFrom(row, headers, "cs"))
      }),
      pitching: (row, headers) => ({
        ERA: toNumber(valueFrom(row, headers, "era")),
        W: toNumber(valueFrom(row, headers, "w")),
        L: toNumber(valueFrom(row, headers, "l")),
        P_GP: toNumber(valueFromFirst(row, headers, ["app", "apps", "gp", "appearances"])),
        GS: toNumber(valueFrom(row, headers, "gs")),
        IP: toNumber(valueFrom(row, headers, "ip")),
        P_H: toNumber(valueFrom(row, headers, "h")),
        P_R: toNumber(valueFrom(row, headers, "r")),
        P_ER: toNumber(valueFrom(row, headers, "er")),
        P_BB: toNumber(valueFrom(row, headers, "bb")),
        P_SO: toNumber(valueFrom(row, headers, "k")),
        P_K9: toNumber(valueFrom(row, headers, "k/9")),
        P_HR: toNumber(valueFrom(row, headers, "hr")),
        P_2B: toNumber(valueFrom(row, headers, "2b")),
        P_3B: toNumber(valueFrom(row, headers, "3b")),
        WHIP: toNumber(valueFrom(row, headers, "whip")),
        BF: toNumber(valueFrom(row, headers, "bf")),
        P_WP: toNumber(valueFrom(row, headers, "wp")),
        P_HBP: toNumber(valueFrom(row, headers, "hbp")),
        P_AB: toNumber(valueFrom(row, headers, "ab")),
        CG: toNumber(valueFrom(row, headers, "cg")),
        SHO: toNumber(valueFrom(row, headers, "sho")),
        SV: toNumber(valueFrom(row, headers, "sv")),
        SFA: toNumber(valueFrom(row, headers, "sfa")),
        SHA: toNumber(valueFrom(row, headers, "sha"))
      }),
      fielding: (row, headers) => ({
        TC: toNumber(valueFrom(row, headers, "tc")),
        PO: toNumber(valueFrom(row, headers, "po")),
        A: toNumber(valueFrom(row, headers, "a")),
        E: toNumber(valueFrom(row, headers, "e")),
        F_PCT: toNumber(valueFrom(row, headers, "f%")),
        DP: toNumber(valueFrom(row, headers, "dp")),
        SBA: toNumber(valueFrom(row, headers, "sba")),
        RCS: toNumber(valueFrom(row, headers, "rcs")),
        RCS_PCT: toNumber(valueFrom(row, headers, "rcs%")),
        PB: toNumber(valueFrom(row, headers, "pb")),
        CI: toNumber(valueFrom(row, headers, "ci"))
      })
    };
  }

  function basePlayer(deps, number, first, last, extra = {}) {
    const uid = required("uid", deps);
    return {
      id: uid("player"),
      number,
      first,
      last,
      pronunciation: "",
      position: "",
      hometown: "",
      classYear: "",
      height: "",
      weight: "",
      notes: "",
      storyRead: "",
      quickHit: "",
      matchupNote: "",
      producerNote: "",
      handedness: "",
      side: deps.activeSide || "home",
      stats: {},
      confStats: {},
      ...extra
    };
  }

  function parseStatsCsv(text, filename, scope = "overall", deps = {}) {
    const parseCsv = required("parseCsv", deps);
    const rowHasHeaders = required("rowHasHeaders", deps);
    const valueFrom = required("valueFrom", deps);
    const uid = required("uid", deps);
    const rows = parseCsv(text);
    const headerRowIndex = rows.findIndex((row) => rowHasHeaders(row, ["#", "Name"]));
    if (headerRowIndex < 0) {
      throw new Error("Could not find a PrestoSports header row (#, Name, ...).");
    }
    const headers = rows[headerRowIndex].map((header) => String(header).trim());
    const variant = detectVariant(headers);
    if (!variant) {
      throw new Error("Could not detect PrestoSports CSV variant (hitting / baserunning / pitching / fielding).");
    }
    const mapper = statMaps(deps)[variant];
    const bucket = scope === "conference" ? "confStats" : "stats";

    const imported = [];
    rows.slice(headerRowIndex + 1).forEach((row) => {
      const number = String(valueFrom(row, headers, "#") || "").trim();
      const rawName = valueFrom(row, headers, "Name");
      const { first, last } = splitName(rawName);
      if (!number && !first && !last) return;

      const partial = mapper(row, headers);
      imported.push(basePlayer(deps, number, first, last, {
        position: String(valueFrom(row, headers, "Pos") || "").trim(),
        classYear: String(valueFrom(row, headers, "Yr") || "").trim(),
        stats: bucket === "stats" ? partial : {},
        confStats: bucket === "confStats" ? partial : {}
      }));
    });

    return {
      imported,
      source: {
        id: uid("source"),
        type: "csv",
        name: filename,
        importedAt: new Date().toISOString(),
        detail: `${imported.length} ${variant} rows (${scope})`,
        source: "presto",
        scope,
        variant
      },
      variant,
      scope
    };
  }

  function parseRosterTrx(text, filename, deps = {}) {
    const uid = required("uid", deps);
    const lines = String(text || "").split(/\r?\n/);
    const imported = [];
    lines.forEach((rawLine) => {
      if (!rawLine.trim()) return;
      const fields = rawLine.split("@").map((f) => f.trim());
      if (fields.length < 6) return;
      const jersey = fields[1] || "";
      const fullName = fields[4] || "";
      const position = fields[5] || "";
      const height = fields[6] || "";
      const weight = fields[7] || "";
      const hometown = fields[8] || "";
      if (!jersey && !fullName) return;
      const { first, last } = splitName(fullName);
      let handedness = "";
      if (/^LHP/i.test(position)) handedness = "L";
      else if (/^RHP/i.test(position)) handedness = "R";
      imported.push(basePlayer(deps, jersey, first, last, {
        position,
        hometown,
        height,
        weight,
        handedness
      }));
    });

    if (!imported.length) {
      throw new Error("No roster rows parsed from this TRX/TXT roster file.");
    }

    return {
      imported,
      source: {
        id: uid("source"),
        type: String(filename || "").toLowerCase().endsWith(".txt") ? "txt" : "trx",
        name: filename,
        importedAt: new Date().toISOString(),
        detail: `${imported.length} roster rows`,
        source: "presto",
        scope: "roster",
        variant: "roster"
      }
    };
  }

  global.PrestoSports = {
    detectVariant,
    isCsvHeader,
    splitName,
    isSupportedRosterFilename,
    statKeysForVariant,
    parseStatsCsv,
    parseRosterTrx
  };
})(window);
