sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], function (Controller, MessageToast) {
    "use strict";

    return Controller.extend("budget.alert.budget.controller.Predictions", {

        onInit: function () {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("predictions").attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            const sProjectID = oEvent.getParameter("arguments").projectID;
            console.log("🔍 Route matched for project:", sProjectID);
            this._loadPredictionData(sProjectID);
        },

        _loadPredictionData: function (sProjectID) {
            console.log("📊 Loading prediction data for:", sProjectID);
            
            // Create mock data for now since we're not running AI predictions
            const mockData = {
                ProjectID: sProjectID,
                Department: "IT",
                AllocatedBudget: 150000,
                TimePeriod: "Q1 2024",
                RiskLevel: "Medium",
                Confidence: "85%",
                PredictedOverspendDate: "2024-03-15",
                ActionPlan: "Monitor spending closely and review budget allocation",
                EscalationLetter: "Dear Manager, This project requires attention due to medium risk level..."
            };
            
            const oViewModel = new sap.ui.model.json.JSONModel(mockData);
            this.getView().setModel(oViewModel, "view");
            this.getView().bindElement({
                path: "/",
                model: "view"
            });
            
            console.log("✅ Mock prediction data loaded");
        },

        onBack: function () {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("RouteBudgetAlert");
        },

        // Formatters
        formatRiskState: function(sRiskLevel) {
            switch(sRiskLevel) {
                case "High": return "Error";
                case "Medium": return "Warning";
                case "Low": return "Success";
                default: return "None";
            }
        },

        formatRiskIcon: function(sRiskLevel) {
            switch(sRiskLevel) {
                case "High": return "sap-icon://alert";
                case "Medium": return "sap-icon://warning";
                case "Low": return "sap-icon://accept";
                default: return "sap-icon://question-mark";
            }
        },

        formatActionPlan: function(sActionPlan) {
            if (!sActionPlan) return "";
            return sActionPlan.replace(/\n/g, "<br/>");
        }

    });
});
