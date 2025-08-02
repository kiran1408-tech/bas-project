sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageToast, MessageBox, Filter, FilterOperator) {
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
            
            const oModel = this.getView().getModel();
            
            const oListBinding = oModel.bindList("/Predictions", undefined, undefined, [
                new Filter("ProjectID", FilterOperator.EQ, sProjectID)
            ]);
            
            oListBinding.requestContexts().then((aContexts) => {
                if (aContexts && aContexts.length > 0) {
                    const prediction = aContexts[0].getObject();
                    console.log("✅ Real prediction data loaded:", prediction);
                    
                    const oBudgetBinding = oModel.bindList("/Budgets", undefined, undefined, [
                        new Filter("ProjectID", FilterOperator.EQ, sProjectID)
                    ]);
                    
                    oBudgetBinding.requestContexts().then((aBudgetContexts) => {
                        let budgetData = {};
                        if (aBudgetContexts && aBudgetContexts.length > 0) {
                            budgetData = aBudgetContexts[0].getObject();
                        }
                        
                        const combinedData = {
                            ...prediction,
                            Department: budgetData.Department || "Unknown",
                            AllocatedBudget: budgetData.AllocatedBudget || 0,
                            TimePeriod: budgetData.TimePeriod || "Unknown"
                        };
                        
                        const oViewModel = new sap.ui.model.json.JSONModel(combinedData);
                        this.getView().setModel(oViewModel, "view");
                        this.getView().bindElement({
                            path: "/",
                            model: "view"
                        });
                        
                    },bind(this));
                    
                } else {
                    console.error("❌ No prediction data found for project " + sProjectID);
                    MessageBox.error("No AI prediction found for this project. Please run analysis first.");
                }
            },bind(this)).catch((err) => {
                console.error("❌ Failed to load prediction data:", err);
                MessageBox.error("Failed to load prediction data: " + err.message);
            });
        },

        onBack: function () {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("RouteBudgetAlert");
        },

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
