sap.ui.require.preload({
    "budget/alert/budget/Component.js": function() {
        // This file is auto-generated during build
        // For development, we'll use the regular Component.js
        return sap.ui.define([
            "sap/ui/core/UIComponent",
            "budget/alert/budget/model/models"
        ], function(UIComponent, models) {
            "use strict";
            return UIComponent.extend("budget.alert.budget.Component", {
                metadata: {
                    manifest: "json",
                    interfaces: ["sap.ui.core.IAsyncContentCreation"]
                },
                init: function() {
                    UIComponent.prototype.init.apply(this, arguments);
                    this.setModel(models.createDeviceModel(), "device");
                    this.getRouter().initialize();
                }
            });
        });
    }
});