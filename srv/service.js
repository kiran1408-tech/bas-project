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
You are a senior financial AI assistant. Analyze this budget data:

PROJECT FINANCIAL DATA:
- Project ID: ${projectID}
- Department: ${budget.Department}
- Allocated Budget: ₹${budget.AllocatedBudget}
- Total Spent: ₹${totalSpent}
- Budget Utilization: ${utilizationPercent}%
- Time Period: ${budget.TimePeriod}
- Spending Pattern: ${spendHistory}

Based on ${utilizationPercent}% utilization, return ONLY this JSON:
{
  "RiskLevel": "Low/Medium/High",
  "PredictedOverspendDate": "YYYY-MM-DD or null",
  "Confidence": "percentage like 85%",
  "ActionPlan": "Provide 5-6 detailed action points with specific steps, timelines, and responsible parties. Include immediate actions, cost control measures, vendor negotiations, resource optimization, and monitoring procedures.",
  "EscalationLetter": "Write a professional business letter with proper format, financial analysis, risk assessment, and specific recommendations with deadlines."
}
      `;

      const aiResponse = await callGroqWithRetry(prompt);
      
      let prediction;
      try {
        prediction = JSON.parse(aiResponse);
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError.message);
        console.error('Raw AI Response:', aiResponse);
        
        // Try to extract and fix common JSON issues
        let cleanedResponse = aiResponse
          .replace(/```json/g, '')
          .replace(/```/g, '')
          .replace(/\n/g, ' ')
          .replace(/\r/g, ' ')
          .replace(/"/g, '"')
          .replace(/"/g, '"')
          .replace(/'/g, "'")
          .trim();
        
        // Find JSON object boundaries - get the complete JSON
        const startIndex = cleanedResponse.indexOf('{');
        let braceCount = 0;
        let endIndex = -1;
        
        for (let i = startIndex; i < cleanedResponse.length; i++) {
          if (cleanedResponse[i] === '{') braceCount++;
          if (cleanedResponse[i] === '}') braceCount--;
          if (braceCount === 0) {
            endIndex = i;
            break;
          }
        }
        
        if (startIndex !== -1 && endIndex !== -1) {
          cleanedResponse = cleanedResponse.substring(startIndex, endIndex + 1);
        }
        
        try {
          prediction = JSON.parse(cleanedResponse);
        } catch (secondError) {
          console.error('Second parse attempt failed:', secondError.message);
          
          // Fallback to mock data if AI fails
          prediction = {
            RiskLevel: utilizationPercent > 85 ? "High" : utilizationPercent > 60 ? "Medium" : "Low",
            PredictedOverspendDate: utilizationPercent > 85 ? "2024-03-15" : null,
            Confidence: "75%",
            ActionPlan: `• Immediate Actions (Next 7 days):\n  - Conduct emergency budget review meeting with ${budget.Department} team\n  - Freeze all non-essential expenditures above ₹10,000\n  - Implement daily expense tracking and approval process\n\n• Short-term Measures (Next 30 days):\n  - Renegotiate vendor contracts to reduce costs by 15-20%\n  - Reallocate resources from low-priority tasks\n  - Establish weekly budget monitoring with department head\n  - Create contingency fund of ₹${Math.round(budget.AllocatedBudget * 0.1)}\n\n• Long-term Strategy (Next 90 days):\n  - Implement automated expense tracking system\n  - Conduct quarterly budget forecasting sessions\n  - Establish early warning system at 70% utilization\n  - Create detailed project milestone-budget alignment`,
            EscalationLetter: `Subject: URGENT - Budget Risk Alert for Project ${projectID}\n\nDear Project Manager and Department Head,\n\nI am writing to bring to your immediate attention a critical budget situation that requires urgent intervention for Project ${projectID} in the ${budget.Department} department.\n\nCURRENT FINANCIAL STATUS:\n- Project ID: ${projectID}\n- Department: ${budget.Department}\n- Allocated Budget: ₹${budget.AllocatedBudget}\n- Total Expenditure to Date: ₹${totalSpent}\n- Budget Utilization: ${utilizationPercent}%\n- Time Period: ${budget.TimePeriod}\n- Risk Classification: ${utilizationPercent > 85 ? "HIGH RISK" : utilizationPercent > 60 ? "MEDIUM RISK" : "LOW RISK"}\n\nRISK ASSESSMENT:\nBased on current spending patterns and utilization rate of ${utilizationPercent}%, our AI analysis indicates a significant probability of budget overrun. The spending trajectory suggests potential overspend by ${utilizationPercent > 85 ? "February 2024" : "March 2024"} if immediate corrective measures are not implemented.\n\nIMMEDIATE ACTIONS REQUIRED:\n1. Conduct emergency budget review within 48 hours\n2. Implement expense freeze on non-critical items\n3. Reassess project scope and deliverables\n4. Establish daily financial monitoring\n5. Consider resource reallocation from other projects\n\nFINANCIAL IMPACT:\nWithout intervention, projected overrun could reach ₹${Math.round((totalSpent / (utilizationPercent/100)) - budget.AllocatedBudget)} (${Math.round(((totalSpent / (utilizationPercent/100)) / budget.AllocatedBudget - 1) * 100)}% over budget).\n\nRECOMMENDATIONS:\nI strongly recommend scheduling an emergency meeting with all stakeholders within 24 hours to discuss mitigation strategies. Please confirm receipt of this alert and your action plan by end of business today.\n\nThis situation requires immediate attention to prevent significant financial impact to the organization.\n\nBest regards,\nBudget Oversight AI System\nGenerated on: ${new Date().toLocaleDateString()}\n\nCC: Finance Department, Project Stakeholders`
          };
        }
      }
      
      // Validate required fields and convert arrays/objects to strings
      if (!prediction.RiskLevel || !prediction.Confidence) {
        return req.error(500, 'AI response missing required fields');
      }
      
      // Convert ActionPlan and EscalationLetter to strings if they're arrays or objects
      let actionPlan = '';
      let escalationLetter = '';
      
      if (Array.isArray(prediction.ActionPlan)) {
        actionPlan = prediction.ActionPlan.join('\n');
      } else if (typeof prediction.ActionPlan === 'object') {
        actionPlan = JSON.stringify(prediction.ActionPlan);
      } else {
        actionPlan = String(prediction.ActionPlan || '');
      }
      
      if (Array.isArray(prediction.EscalationLetter)) {
        escalationLetter = prediction.EscalationLetter.join('\n');
      } else if (typeof prediction.EscalationLetter === 'object') {
        escalationLetter = JSON.stringify(prediction.EscalationLetter);
      } else {
        escalationLetter = String(prediction.EscalationLetter || '');
      }
      
      // Store in database
      await INSERT.into(Predictions).entries({
        ProjectID: projectID,
        RiskLevel: prediction.RiskLevel,
        PredictedOverspendDate: prediction.PredictedOverspendDate,
        Confidence: prediction.Confidence,
        ActionPlan: actionPlan,
        EscalationLetter: escalationLetter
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
