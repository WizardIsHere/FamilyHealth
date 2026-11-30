const MODEL = "gemini-2.5-flash";
const BASE = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

type ExtractedResult = {
  test_name: string;
  value: string;
  value_num: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
};

type Extraction = { report_date: string | null; results: ExtractedResult[] };

const EXTRACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    report_date: { type: "STRING", nullable: true, description: "YYYY-MM-DD if shown on the report" },
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          test_name: { type: "STRING" },
          value: { type: "STRING" },
          value_num: { type: "NUMBER", nullable: true },
          unit: { type: "STRING", nullable: true },
          ref_low: { type: "NUMBER", nullable: true },
          ref_high: { type: "NUMBER", nullable: true },
        },
        required: ["test_name", "value"],
      },
    },
  },
  required: ["results"],
};

async function callGemini(body: object) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const res = await fetch(`${BASE}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini request failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned no content");
  return text as string;
}

export async function extractLabResults(fileBase64: string, mimeType: string): Promise<Extraction> {
  const text = await callGemini({
    contents: [
      {
        parts: [
          { inline_data: { mime_type: mimeType, data: fileBase64 } },
          {
            text: "Extract every lab test result from this report: test name, value, unit, and reference range if shown. Also extract the report date if visible.",
          },
        ],
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseSchema: EXTRACTION_SCHEMA },
  });
  return JSON.parse(text) as Extraction;
}

const SUMMARY_SYSTEM_PROMPT = `You explain lab report results in plain, simple English for a family member who is not medically trained.
Rules you must always follow:
- You explain, you never diagnose. Never suggest a treatment, dosage change, or diagnosis.
- Every response must end with: "This is not medical advice — please discuss these results with your doctor."
- Keep it short: 3-5 sentences, plain language, no jargon.
- If values are flagged HIGH/LOW/CRITICAL, mention them by name and say they're worth discussing with a doctor — do not speculate on causes.`;

export async function summarizeLabResults(
  results: { testName: string; value: string; unit: string | null; flag: string }[],
  member: { age: number; sex: string },
  activeMedNames: string[]
): Promise<string> {
  const resultLines = results.map((r) => `${r.testName}: ${r.value}${r.unit ? ` ${r.unit}` : ""} (${r.flag})`).join("\n");
  const userTurn = `Member: age ${member.age}, sex ${member.sex}.
Current medications: ${activeMedNames.length ? activeMedNames.join(", ") : "none recorded"}.

Lab results:
${resultLines}`;

  return callGemini({
    systemInstruction: { parts: [{ text: SUMMARY_SYSTEM_PROMPT }] },
    contents: [{ parts: [{ text: userTurn }] }],
  });
}
