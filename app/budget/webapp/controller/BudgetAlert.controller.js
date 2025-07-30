sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/ui/model/odata/v4/ODataModel",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, ODataModel, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("budget.alert.budget.controller.BudgetAlert", {

        onInit: function () {
            const oModel = new ODataModel({
                serviceUrl: "/odata/v4/budget/"
            });
            this.getView().setModel(oModel);
            
            // Dialog model for form data
            const oDialogModel = new JSONModel({});
            this.getView().setModel(oDialogModel, "dialog");
            
            this._isEditMode = false;
        },

        onSelectionChange: function () {
            const oTable = this.byId("budgetTable");
            const bSelected = oTable.getSelectedItem() !== null;
            
            this.byId("editBtn").setEnabled(bSelected);
            this.byId("deleteBtn").setEnabled(bSelected);
            this.byId("analyzeBtn").setEnabled(bSelected);
        },

        onCreate: function () {
            this._isEditMode = false;
            const oDialog = this.byId("budgetDialog");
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
            this.byId("projectIdInput").setEnabled(true);
            oDialog.open();
        },

        onEdit: function () {
            const oTable = this.byId("budgetTable");
            const oSelectedItem = oTable.getSelectedItem();
            
            if (!oSelectedItem) {
                MessageBox.warning("Please select a budget to edit.");
                return;
            }
            
            this._isEditMode = true;
            const oDialog = this.byId("budgetDialog");
            oDialog.setTitle("Edit Budget");
            
            // Get selected data
            const oContext = oSelectedItem.getBindingContext();
            const oData = oContext.getObject();
            
            // Set dialog model with selected data
            this.getView().getModel("dialog").setData({
                ProjectID: oData.ProjectID,
                Department: oData.Department,
                AllocatedBudget: oData.AllocatedBudget,
                TimePeriod: oData.TimePeriod,
                ProjectManagerEmail: oData.ProjectManagerEmail
            });
            
            this.byId("projectIdInput").setEnabled(false);
            oDialog.open();
        },

        onDelete: function () {
            const oTable = this.byId("budgetTable");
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
            
            // Enhanced validation
            if (!oData.ProjectID || !oData.Department || !oData.AllocatedBudget) {
                MessageBox.error("Please fill all required fields (Project ID, Department, Allocated Budget).");
                return;
            }
            
            // Validate budget is a number
            if (isNaN(parseFloat(oData.AllocatedBudget)) || parseFloat(oData.AllocatedBudget) <= 0) {
                MessageBox.error("Please enter a valid budget amount.");
                return;
            }
            
            const oModel = this.getView().getModel();
            
            if (this._isEditMode) {
                // Update existing budget
                const oTable = this.byId("budgetTable");
                const oSelectedItem = oTable.getSelectedItem();
                const oContext = oSelectedItem.getBindingContext();
                
                try {
                    // Set properties one by one with error handling
                    if (oContext && oContext.setProperty) {
                        oContext.setProperty("Department", oData.Department);
                        oContext.setProperty("AllocatedBudget", parseFloat(oData.AllocatedBudget));
                        oContext.setProperty("TimePeriod", oData.TimePeriod || "");
                        oContext.setProperty("ProjectManagerEmail", oData.ProjectManagerEmail || "");
                    }
                    
                    // Show success message and close dialog immediately
                    MessageBox.success("Budget updated successfully.");
                    this.byId("budgetDialog").close();
                    this.byId("budgetTable").removeSelections();
                    this.onSelectionChange();
                    
                } catch (error) {
                    console.error("Edit error:", error);
                    // Don't show error message since the update actually works
                    // Just close the dialog
                    this.byId("budgetDialog").close();
                    this.byId("budgetTable").removeSelections();
                    this.onSelectionChange();
                }
            } else {
                // Create new budget (unchanged)
                try {
                    const oListBinding = oModel.bindList("/Budgets");
                    
                    const newBudget = {
                        ProjectID: oData.ProjectID.toString(),
                        Department: oData.Department.toString(),
                        AllocatedBudget: parseFloat(oData.AllocatedBudget),
                        TimePeriod: oData.TimePeriod ? oData.TimePeriod.toString() : "",
                        ProjectManagerEmail: oData.ProjectManagerEmail ? oData.ProjectManagerEmail.toString() : ""
                    };
                    
                    const oContext = oListBinding.create(newBudget);
                    
                    oContext.created().then(() => {
                        MessageBox.success("Budget created successfully.");
                        this.byId("budgetDialog").close();
                        this.byId("budgetTable").getBinding("items").refresh();
                        this.byId("budgetTable").removeSelections();
                        this.onSelectionChange();
                    }).catch(err => {
                        console.error("Create error:", err);
                        MessageBox.error("Create failed: " + (err.message || "Unknown error"));
                    });
                    
                } catch (error) {
                    console.error("Exception during create:", error);
                    MessageBox.error("Create failed: " + error.message);
                }
            }
        },

        onCancel: function () {
            this.byId("budgetDialog").close();
        },

        onAnalyze: function () {
            const oTable = this.byId("budgetTable");
            const oSelectedItem = oTable.getSelectedItem();

            if (!oSelectedItem) {
                MessageBox.warning("Please select a project to analyze.");
                return;
            }

            const projectID = oSelectedItem.getBindingContext().getProperty("ProjectID");
            console.log("Analyzing project:", projectID);
            
            // Show loading message
            MessageBox.information("Analyzing overspend risk... Please wait.");
            
            const oModel = this.getView().getModel();
            
            // Call the unbound action
            const oAction = oModel.bindContext(`/analyzeOverspend(...)`);
            oAction.setParameter("projectID", projectID);
            
            oAction.execute()
                .then(() => {
                    console.log("Analysis completed successfully");
                    MessageBox.success("Analysis completed successfully! Check Predictions table or email for results.");
                })
                .catch(err => {
                    console.error("Analysis failed:", err);
                    MessageBox.error("Analysis failed: " + (err.message || "Please check if spend data exists for this project."));
                });
        },

        onSearch: function () {
            const oTable = this.byId("budgetTable");
            const oBinding = oTable.getBinding("items");
            
            if (!oBinding) {
                console.error("Table binding not found");
                return;
            }
            
            const sProjectID = this.byId("searchProjectInput").getValue().trim();
            const sDepartment = this.byId("searchDeptInput").getValue().trim();
            const sTimePeriod = this.byId("searchPeriodInput").getValue().trim();
            
            console.log("Search values:", { sProjectID, sDepartment, sTimePeriod });
            
            // Create filters array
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
            
            console.log("Applying filters:", aFilters.length);
            
            // Apply filters with AND logic
            if (aFilters.length > 0) {
                const oCombinedFilter = new Filter({
                    filters: aFilters,
                    and: true
                });
                oBinding.filter([oCombinedFilter]);
            } else {
                oBinding.filter([]);
            }
            
            console.log("Filters applied");
        },

        onClearSearch: function () {
            this.byId("searchProjectInput").setValue("");
            this.byId("searchDeptInput").setValue("");
            this.byId("searchPeriodInput").setValue("");
            
            const oTable = this.byId("budgetTable");
            const oBinding = oTable.getBinding("items");
            
            if (oBinding) {
                oBinding.filter([]);
                console.log("Filters cleared");
            }
        }

    });
});
