sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/m/Button",
    "sap/ui/model/odata/v4/ODataModel",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/BusyDialog"
], function (Controller, MessageBox, MessageToast, Button, ODataModel, JSONModel, Filter, FilterOperator, BusyDialog) {
    "use strict";

    return Controller.extend("budget.alert.budget.controller.BudgetAlert", {

        onInit: function () {
            // Remove the manual model creation since it's now in manifest.json
            // const oModel = new ODataModel({
            //     serviceUrl: "/odata/v4/budget/"
            // });
            // this.getView().setModel(oModel);
            
            // Dialog model for form data
            const oDialogModel = new JSONModel({});
            this.getView().setModel(oDialogModel, "dialog");
            
            this._isEditMode = false;
        },

        onSelectionChange: function () {
            const oTable = this.byId("budgetAlertTable");
            const oSelectedItem = oTable.getSelectedItem();
            const bSelected = oSelectedItem !== null;
            
            this.byId("budgetAlertEditBtn").setEnabled(bSelected);
            this.byId("budgetAlertDeleteBtn").setEnabled(bSelected);
            this.byId("budgetAlertAnalyzeBtn").setEnabled(bSelected);

            // Reset analyze button to original state when selection changes
            this._resetAnalyzeButton();
        },

        _resetAnalyzeButton: function() {
            const oAnalyzeBtn = this.byId("analyzeBtn");
            if (oAnalyzeBtn) {
                // Reset to original analyze button
                oAnalyzeBtn.setText("Analyze Risk");
                oAnalyzeBtn.setIcon("sap-icon://trend-up");
                oAnalyzeBtn.setType("Emphasized");

                // Remove view analysis handler and restore analyze handler
                oAnalyzeBtn.detachPress(this.onViewAnalysis, this);
                oAnalyzeBtn.attachPress(this.onAnalyze, this);

                // Clear stored project ID
                this._analyzedProjectID = null;
            }
        },

        onCreate: function () {
            this._isEditMode = false;
            const oDialog = this.byId("budgetAlertDialog");
            
            if (!oDialog) {
                console.error("Dialog not found!");
                return;
            }
            
            oDialog.setTitle("Create Budget");
            
            // Clear dialog model with proper structure
            this.getView().getModel("dialog").setData({
                ProjectID: "",
                Department: "",
                AllocatedBudget: "",
                TimePeriod: "",
                ProjectManagerEmail: ""
            });
            
            // Enable project ID input for create
            this.byId("budgetAlertProjectIdInput").setEnabled(true);
            oDialog.open();
        },

        onEdit: function () {
            const oTable = this.byId("budgetAlertTable");
            const oSelectedItem = oTable.getSelectedItem();
            
            if (!oSelectedItem) {
                MessageBox.warning("Please select a budget to edit.");
                return;
            }
            
            this._isEditMode = true;
            const oDialog = this.byId("budgetAlertDialog");
            
            if (!oDialog) {
                console.error("Dialog not found!");
                return;
            }
            
            oDialog.setTitle("Edit Budget");
            
            // Get selected data
            const oContext = oSelectedItem.getBindingContext();
            const oData = oContext.getObject();
            
            console.log("Editing data:", oData);
            
            // Set dialog model with selected data
            this.getView().getModel("dialog").setData({
                ProjectID: oData.ProjectID,
                Department: oData.Department,
                AllocatedBudget: oData.AllocatedBudget,
                TimePeriod: oData.TimePeriod,
                ProjectManagerEmail: oData.ProjectManagerEmail
            });
            
            // Disable project ID input for edit
            this.byId("budgetAlertProjectIdInput").setEnabled(false);
            oDialog.open();
        },

        onDelete: function () {
            const oTable = this.byId("budgetAlertTable");
            const oSelectedItem = oTable.getSelectedItem();
            
            if (!oSelectedItem) {
                MessageBox.warning("Please select a budget to delete.");
                return;
            }
            
            const oContext = oSelectedItem.getBindingContext();
            const sProjectID = oContext.getProperty("ProjectID");
            
            MessageBox.confirm(`Are you sure you want to delete budget for Project ${sProjectID}?`, {
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.OK) {
                        oContext.delete().then(() => {
                            MessageBox.success("Budget deleted successfully.");
                            this.onSelectionChange();
                        }).catch(err => {
                            MessageBox.error("Delete failed: " + err.message);
                        });
                    }
                }
            });
        },

        onSave: function () {
            const oDialogModel = this.getView().getModel("dialog");
            const oData = oDialogModel.getData();
            
            if (!oData.ProjectID || !oData.Department || !oData.AllocatedBudget) {
                MessageBox.error("Please fill all required fields.");
                return;
            }
            
            const oModel = this.getView().getModel();
            
            if (this._isEditMode) {
                // Edit mode
                const oTable = this.byId("budgetAlertTable");
                const oSelectedItem = oTable.getSelectedItem();
                
                if (!oSelectedItem) {
                    MessageBox.error("No item selected for editing.");
                    return;
                }
                
                const oContext = oSelectedItem.getBindingContext();
                
                try {
                    // Update properties
                    oContext.setProperty("Department", oData.Department);
                    oContext.setProperty("AllocatedBudget", parseFloat(oData.AllocatedBudget));
                    oContext.setProperty("TimePeriod", oData.TimePeriod || "");
                    oContext.setProperty("ProjectManagerEmail", oData.ProjectManagerEmail || "");
                    
                    // Submit changes
                    oModel.submitBatch("updateGroup").then(() => {
                        MessageBox.success("Budget updated successfully.");
                        this.byId("budgetAlertDialog").close();
                        this.byId("budgetAlertTable").removeSelections();
                        this.onSelectionChange();
                    }).catch(err => {
                        console.error("Update failed:", err);
                        MessageBox.error("Update failed: " + err.message);
                    });
                    
                } catch (error) {
                    console.error("Edit error:", error);
                    MessageBox.error("Edit failed: " + error.message);
                }
            } else {
                // Create mode
                const oListBinding = oModel.bindList("/Budgets");
                const newBudget = {
                    ProjectID: oData.ProjectID,
                    Department: oData.Department,
                    AllocatedBudget: parseFloat(oData.AllocatedBudget),
                    TimePeriod: oData.TimePeriod || "",
                    ProjectManagerEmail: oData.ProjectManagerEmail || ""
                };
                
                const oContext = oListBinding.create(newBudget);
                oContext.created().then(() => {
                    MessageBox.success("Budget created successfully.");
                    this.byId("budgetAlertDialog").close();
                    this.byId("budgetAlertTable").getBinding("items").refresh();
                }).catch(err => {
                    MessageBox.error("Create failed: " + err.message);
                });
            }
        },

        onCancel: function () {
            this.byId("budgetAlertDialog").close();
        },

        onAnalyze: function () {
            const oTable = this.byId("budgetAlertTable");
            const oSelectedItem = oTable.getSelectedItem();

            if (!oSelectedItem) {
                MessageBox.warning("Please select a project to analyze.");
                return;
            }

            const oContext = oSelectedItem.getBindingContext();
            const projectID = oContext.getProperty("ProjectID");
            
            // Show loading dialog
            const oBusyDialog = new BusyDialog({
                text: "Analyzing project with AI..."
            });
            oBusyDialog.open();
            
            // Call the backend AI analysis
            const oModel = this.getView().getModel();
            const oAction = oModel.bindContext("/analyzeOverspend(...)");
            oAction.setParameter("projectID", projectID);
            
            oAction.execute()
                .then(() => {
                    oBusyDialog.close();
                    // Add small delay to ensure data is saved
                    setTimeout(() => {
                        this._fetchAndShowPrediction(projectID);
                    }, 1000);
                })
                .catch(err => {
                    oBusyDialog.close();
                    MessageBox.error("AI Analysis failed: " + err.message);
                });
        },

        _fetchAndShowPrediction: function(projectID) {
            const oModel = this.getView().getModel();
            
            // Use OData V4 binding to fetch prediction data
            const oListBinding = oModel.bindList("/Predictions", undefined, undefined, [
                new Filter("ProjectID", FilterOperator.EQ, projectID)
            ]);
            
            oListBinding.requestContexts().then((aContexts) => {
                if (aContexts && aContexts.length > 0) {
                    const prediction = aContexts[0].getObject();
                    console.log("📊 Fetched Prediction Data:", prediction);
                    console.log("📊 ActionPlan:", prediction.ActionPlan);
                    console.log("📊 EscalationLetter:", prediction.EscalationLetter);
                    this._showAnalysisPopup(projectID, prediction);
                } else {
                    console.error("No prediction data found for project " + projectID);
                    MessageBox.error("No prediction data found for project " + projectID);
                }
            }).catch((err) => {
                console.error("Failed to fetch prediction data:", err);
                MessageBox.error("Failed to fetch prediction data: " + err.message);
            });
        },

        _showAnalysisPopup: function(projectID, predictionData) {
            console.log("📊 Prediction Data:", predictionData); // Debug log
            
            const oDialog = new sap.m.Dialog({
                title: "AI Analysis Results - Project " + projectID,
                contentWidth: "80%",
                contentHeight: "90%",
                resizable: true,
                draggable: true,
                content: [
                    new sap.m.VBox({
                        class: "sapUiMediumMargin",
                        items: [
                            // Risk Analysis Panel
                            new sap.m.Panel({
                                headerText: "AI Risk Analysis",
                                class: "sapUiResponsiveMargin",
                                content: [
                                    new sap.m.VBox({
                                        class: "sapUiSmallMargin",
                                        items: [
                                            new sap.m.HBox({
                                                alignItems: "Center",
                                                items: [
                                                    new sap.m.Label({ text: "Risk Level: " }),
                                                    new sap.m.ObjectStatus({
                                                        text: predictionData.RiskLevel || "Unknown",
                                                        state: predictionData.RiskLevel === "High" ? "Error" : predictionData.RiskLevel === "Medium" ? "Warning" : "Success"
                                                    })
                                                ]
                                            }),
                                            new sap.m.Label({ text: "Confidence: " + (predictionData.Confidence || "N/A") }),
                                            new sap.m.Label({ text: "Predicted Date: " + (predictionData.PredictedOverspendDate || "No overspend predicted") })
                                        ]
                                    })
                                ]
                            }),
                            
                            // Action Plan Panel - Enhanced
                            new sap.m.Panel({
                                headerText: "AI Recommended Actions",
                                class: "sapUiResponsiveMargin",
                                expanded: true,
                                content: [
                                    new sap.m.ScrollContainer({
                                        height: "300px",
                                        vertical: true,
                                        content: [
                                            new sap.m.FormattedText({
                                                htmlText: predictionData.ActionPlan ? 
                                                    predictionData.ActionPlan
                                                        .replace(/\n\s*\n/g, "<br/><br/>")  // Double line breaks
                                                        .replace(/\n/g, "<br/>")           // Single line breaks
                                                        .replace(/\t/g, "&nbsp;&nbsp;&nbsp;&nbsp;")
                                                        .replace(/\s+/g, " ")              // Multiple spaces to single
                                                        .trim() : 
                                                    "<em>No action plan available</em>",
                                                class: "sapUiSmallMargin"
                                            })
                                        ]
                                    })
                                ]
                            }),
                            
                            // Escalation Letter Panel - Enhanced
                            new sap.m.Panel({
                                headerText: "AI Generated Escalation Letter",
                                class: "sapUiResponsiveMargin",
                                expanded: true,
                                content: [
                                    new sap.m.ScrollContainer({
                                        height: "300px",
                                        vertical: true,
                                        content: [
                                            new sap.m.FormattedText({
                                                htmlText: predictionData.EscalationLetter ? 
                                                    predictionData.EscalationLetter
                                                        .replace(/\n\s*\n/g, "<br/><br/>")  // Double line breaks
                                                        .replace(/\n/g, "<br/>")           // Single line breaks
                                                        .replace(/\t/g, "&nbsp;&nbsp;&nbsp;&nbsp;")
                                                        .replace(/\s+/g, " ")              // Multiple spaces to single
                                                        .trim() : 
                                                    "<em>No escalation letter available</em>",
                                                class: "sapUiSmallMargin"
                                            })
                                        ]
                                    })
                                ]
                            })
                        ]
                    })
                ]
            });

            oDialog.open();
        },

        _showAnalysisButton: function(projectID) {
            // Store the analyzed project ID
            this._analyzedProjectID = projectID;

            // Show a "View Analysis" button or enable navigation
            const oTable = this.byId("budgetTable");
            const oSelectedItem = oTable.getSelectedItem();

            if (oSelectedItem) {
                // Add a visual indicator that analysis is complete
                const oContext = oSelectedItem.getBindingContext();
                if (oContext) {
                    // You could add a property to indicate analysis is ready
                    console.log("✅ Analysis ready for project:", projectID);

                    // Show a dialog with analysis results and navigation option
                    this._showAnalysisDialog(projectID);
                }
            }
        },

        _showAnalysisDialog: function(projectID) {
            const oDialog = new sap.m.Dialog({
                title: "AI Analysis Complete",
                type: "Message",
                content: [
                    new sap.m.Text({
                        text: `AI analysis for project ${projectID} has been completed successfully. Would you like to view the detailed analysis results?`
                    })
                ],
                beginButton: new sap.m.Button({
                    text: "View Analysis",
                    type: "Emphasized",
                    press: () => {
                        oDialog.close();
                        this._navigateToPredictions(projectID);
                    }
                }),
                endButton: new sap.m.Button({
                    text: "Later",
                    press: () => {
                        oDialog.close();
                    }
                }),
                afterClose: () => {
                    oDialog.destroy();
                }
            });

            oDialog.open();
        },

        _showAnalysisButton: function(projectID) {
            // Store the analyzed project ID
            this._analyzedProjectID = projectID;

            // Change the existing Analyze button to View Analysis button
            const oAnalyzeBtn = this.byId("analyzeBtn");
            if (oAnalyzeBtn) {
                oAnalyzeBtn.setText("View Analysis");
                oAnalyzeBtn.setIcon("sap-icon://detail-view");
                oAnalyzeBtn.setType("Success");

                // Remove old press handler and add new one
                oAnalyzeBtn.detachPress(this.onAnalyze, this);
                oAnalyzeBtn.attachPress(this.onViewAnalysis, this);

                console.log("✅ Analyze button changed to View Analysis button");
            }
        },

        onViewAnalysis: function() {
            console.log("🔍 View Analysis button clicked!");
            console.log("🔍 Analyzed Project ID:", this._analyzedProjectID);

            if (!this._analyzedProjectID) {
                MessageToast.show("No analysis available. Please analyze a project first.");
                return;
            }

            try {
                const oRouter = this.getOwnerComponent().getRouter();

                if (!oRouter) {
                    console.error("❌ Router not available");
                    MessageToast.show("Navigation error: Router not available");
                    return;
                }

                console.log("🚀 Navigating to analysis page for project:", this._analyzedProjectID);

                // Show navigation message
                MessageToast.show("Opening analysis page...");

                oRouter.navTo("predictions", {
                    projectID: this._analyzedProjectID
                });

                console.log("✅ Navigation command sent");

            } catch (error) {
                console.error("❌ Navigation error:", error);
                MessageToast.show("Navigation failed: " + error.message);
            }
        },

        // Fiori Formatters
        formatBudgetState: function(sBudget) {
            if (!sBudget) return "None";
            const budget = parseFloat(sBudget);
            if (budget > 200000) return "Error";
            if (budget > 100000) return "Warning";
            return "Success";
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
        },

        // Fiori Event Handlers
        onRefresh: function() {
            const oTable = this.byId("budgetAlertTable");
            if (oTable) {
                oTable.getBinding("items").refresh();
                MessageToast.show("Data refreshed successfully!");
            }
        },

        onSettings: function() {
            MessageToast.show("Settings - Feature coming soon!");
        },

        onExport: function() {
            MessageToast.show("Export to Excel - Feature coming soon!");
        },

        onItemPress: function(oEvent) {
            const oItem = oEvent.getSource();
            const oContext = oItem.getBindingContext();
            const sProjectID = oContext.getProperty("ProjectID");
            MessageToast.show("Project selected: " + sProjectID);
        },

        onLiveSearch: function () {
            const oView = this.getView();
            const oTable = oView.byId("budgetAlertTable");
        
            const sProjectID = oView.byId("budgetAlertSearchProjectInput").getValue().trim();
            const sDepartment = oView.byId("budgetAlertSearchDeptInput").getValue().trim();
            const sTimePeriod = oView.byId("budgetAlertSearchPeriodInput").getValue().trim();
        
            const aFilters = [];
        
            if (sProjectID) {
                aFilters.push(new Filter("ProjectID", FilterOperator.Contains, sProjectID));
            }
            if (sDepartment) {
                aFilters.push(new Filter("Department", FilterOperator.Contains, sDepartment));
            }
            if (sTimePeriod) {
                aFilters.push(new Filter("TimePeriod", FilterOperator.Contains, sTimePeriod));
            }
        
            const oBinding = oTable.getBinding("items");
            if (oBinding) {
                oBinding.filter(aFilters);
            } else {
                console.warn("No binding found on the table.");
            }
        },        
        
        onClearSearch: function () {
            this.byId("budgetAlertSearchProjectInput").setValue("");
            this.byId("budgetAlertSearchDeptInput").setValue("");
            this.byId("budgetAlertSearchPeriodInput").setValue("");
            
            const oTable = this.byId("budgetAlertTable");
            const oBinding = oTable.getBinding("items");
            
            if (oBinding) {
                oBinding.filter([]);
                console.log("Filters cleared");
            }
        },

        _triggerBackgroundAnalysis: function(projectID) {
            const oModel = this.getView().getModel();
            const oAction = oModel.bindContext(`/analyzeOverspend(...)`);
            oAction.setParameter("projectID", projectID);
            
            oAction.execute()
                .then(() => {
                    console.log("Background analysis completed for:", projectID);
                })
                .catch(err => {
                    console.error("Background analysis failed:", err);
                });
        }

    });
});
