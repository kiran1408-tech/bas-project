const cds = require('@sap/cds');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const sendMail = require('./email'); // Custom email sender module

require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

module.exports = async function (srv) {
  const { Budgets, Spend, Predictions } = cds.entities;

  // ✅ Unbound Action
  srv.on('analyzeOverspend', async (req) => {
    const { projectID } = req.data;

    const budget = await SELECT.one.from(Budgets).where({ ProjectID: projectID });
    const spend = await SELECT.from(Spend).where({ ProjectID: projectID });

    if (!budget) return req.error(404, 'No budget found for Project ID ' + projectID);
    if (!spend.length) return req.error(404, 'No spend records found for Project ID ' + projectID);

    const spendHistory = spend.map(s => `${s.Date}: ₹${s.AmountSpent}`).join('\n');
    const prompt = `
You are a financial AI assistant. Analyze the following:

Project ID: ${projectID}
Department: ${budget.Department}
Allocated Budget: ₹${budget.AllocatedBudget}
Time Period: ${budget.TimePeriod}

Spend History:
${spendHistory}

Predict and return ONLY a valid JSON response:
{
  "RiskLevel": "Low/Medium/High",
  "PredictedOverspendDate": "YYYY-MM-DD or null",
  "Confidence": "percentage like 85%",
  "ActionPlan": "specific recommendations",
  "EscalationLetter": "formal letter content"
}
    `;

    let prediction;
    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const result = await model.generateContent(prompt);
      const aiText = result.response.text();
      
      console.log('Gemini Flash Response:', aiText);
      prediction = JSON.parse(aiText);
    } catch (e) {
      console.error("❌ Gemini API Error:", e.message);
      return req.error(500, "AI response not parsable: " + e.message);
    }

    await INSERT.into(Predictions).entries({
      ProjectID: projectID,
      RiskLevel: prediction.RiskLevel,
      PredictedOverspendDate: prediction.PredictedOverspendDate,
      Confidence: prediction.Confidence,
      ActionPlan: prediction.ActionPlan,
      EscalationLetter: prediction.EscalationLetter
    });

    if (prediction.RiskLevel === 'High') {
      await sendMail(budget.ProjectManagerEmail, prediction);
    }

    return true;
  });
};
