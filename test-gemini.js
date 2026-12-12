require("dotenv").config({ override: true });

async function testGeminiKey() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    console.log("RESULT: GEMINI_API_KEY .env file میں نہیں ملی۔");
    process.exit(1);
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=2",
      {
        method: "GET",
        headers: {
          "x-goog-api-key": apiKey
        }
      }
    );

    const data = await response.json();

    if (response.ok) {
      console.log("SUCCESS: Google API Key قبول ہو گئی ہے۔");
      console.log("اب ہم chat.js کے کوڈ کی جانچ کریں گے۔");
    } else {
      console.log("FAILED: Google نے API Key قبول نہیں کی۔");
      console.log("HTTP Status:", response.status);
      console.log("Google Error:", data?.error?.message || "Unknown error");
    }
  } catch (error) {
    console.log("NETWORK ERROR:", error.message);
  }
}

testGeminiKey();