const cds = require('@sap/cds');
const callGroqWithRetry = require('../utils/genai');
const sendMail = require('./email');

require('dotenv').config();

module.exports = async function (srv) {
  const { Budgets, Spend, Predictions } = cds.entities;

  srv.on('analyzeOverspend', async (req) => {
    const { projectID } = req.data;

    try {
      const budget = await SELECT.one.from(Budgets).where({ ProjectID: projectID });
      const spend = await SELECT.from(Spend).where({ ProjectID: projectID });

      if (!budget) return req.error(404, 'No budget found for Project ID ' + projectID);
      if (!spend.length) return req.error(404, 'No spend records found for Project ID ' + projectID);

      const totalSpent = spend.reduce((sum, s) => sum + parseFloat(s.AmountSpent), 0);
      const utilizationPercent = ((totalSpent / budget.AllocatedBudget) * 100).toFixed(1);
      const spendHistory = spend.map(s => `${s.Date}: ₹${s.AmountSpent}`).join('\n');
      
      const prompt = `
You are a financial AI assistant. Analyze this budget data:

Project ID: ${projectID}
Department: ${budget.Department}
Allocated Budget: ₹${budget.AllocatedBudget}
Total Spent So Far: ₹${totalSpent}
Budget Utilization: ${utilizationPercent}%
Time Period: ${budget.TimePeriod}

Spend History:
${spendHistory}

RISK LEVEL RULES:
- Low Risk: 0-60% budget used
- Medium Risk: 61-85% budget used  
- High Risk: 86%+ budget used

Based on the ${utilizationPercent}% utilization, return ONLY this JSON:
{
  "RiskLevel": "Low/Medium/High",
  "PredictedOverspendDate": "YYYY-MM-DD or null",
  "Confidence": "percentage like 85%",
  "ActionPlan": "specific recommendations based on utilization",
  "EscalationLetter": "formal letter content"
}
      `;

      const aiResponse = await callGroqWithRetry(prompt);
      const prediction = JSON.parse(aiResponse);
      
      // Store in database
      await INSERT.into(Predictions).entries({
        ProjectID: projectID,
        RiskLevel: prediction.RiskLevel,
        PredictedOverspendDate: prediction.PredictedOverspendDate,
        Confidence: prediction.Confidence,
        ActionPlan: prediction.ActionPlan,
        EscalationLetter: prediction.EscalationLetter
      });

      if (prediction.RiskLevel === 'High') {
        // Email would be sent to: budget.ProjectManagerEmail (disabled for now)
      }

      return true;
    } catch (error) {
      console.error('Analysis failed:', error);
      return req.error(500, 'Analysis failed: ' + error.message);
    }
  });
};
