namespace BudgetApp;

entity Budgets {
  key ProjectID : String;
    Department    : String;
      AllocatedBudget : Decimal(15,2);
        TimePeriod    : String;
          ProjectManagerEmail : String;
          }

          entity Spend {
            key ID        : Integer;
              ProjectID     : String;
                Date          : Date;
                  AmountSpent   : Decimal(15,2);
                  }

                  entity Predictions {
                    key ProjectID               : String;
                      RiskLevel               : String;
                        PredictedOverspendDate : Date;
                          Confidence              : Decimal(5,2);
                            
                            }
                            