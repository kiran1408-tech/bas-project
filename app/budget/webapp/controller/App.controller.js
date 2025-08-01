sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "sap/ui/core/Fragment"
], (BaseController, MessageToast, Fragment) => {
  "use strict";

  return BaseController.extend("budget.alert.budget.controller.App", {
      onInit() {
          console.log("🚀 Fiori App Controller initialized");
      },

      onUserMenuPress: function() {
          MessageToast.show("User menu - Feature coming soon!");
      },

      onNotificationPress: function() {
          MessageToast.show("Notifications - Feature coming soon!");
      },

      onSearchPress: function() {
          MessageToast.show("Global search - Feature coming soon!");
      }
  });
});