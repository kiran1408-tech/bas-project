using { BudgetApp as my } from '../db/schema';

service BudgetService {
  entity Budgets      as projection on my.Budgets;
  entity Spend        as projection on my.Spend;
  entity Predictions  as projection on my.Predictions;

  action analyzeOverspend(projectID: String) returns Boolean;
};