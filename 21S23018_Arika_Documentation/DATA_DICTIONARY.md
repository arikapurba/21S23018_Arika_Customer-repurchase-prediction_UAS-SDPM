# Data Dictionary

## 1. Purpose

This document describes the transaction fields and customer-level
variables relevant to the Customer Repurchase Prediction project.

The source dataset is the UCI Online Retail dataset. Its original
structure is transaction-line level. The project derives customer-level
features for binary repurchase prediction.

> **Important:** The exact column names and data types should be checked
> against the downloaded source file and the processed feature table.
> This dictionary describes the commonly distributed UCI Online Retail
> schema and the features identified in this project. If the
> implementation uses different names or definitions, update this
> document to match the actual files.

## 2. Source Transaction Fields

  -----------------------------------------------------------------------
  Field             Typical data type Description       Notes
  ----------------- ----------------- ----------------- -----------------
  InvoiceNo         String /          Invoice           Cancellation
                    categorical       identifier        invoices may use
                                                        a special prefix
                                                        in the source
                                                        data

  StockCode         String /          Product or stock  Can be used to
                    categorical       identifier        count distinct
                                                        products

  Description       String            Product           May contain
                                      description       missing values or
                                                        inconsistent text

  Quantity          Integer           Quantity on an    Negative values
                                      invoice line      may represent
                                                        returns or
                                                        adjustments

  InvoiceDate       Date/time         Date and time of  Used for
                                      invoice           time-based
                                                        aggregation and
                                                        temporal
                                                        splitting

  UnitPrice         Decimal           Unit price of an  Inspect zero and
                                      item              negative values

  CustomerID        Identifier /      Customer          Required for
                    nullable          identifier        customer-level
                                                        aggregation when
                                                        available

  Country           Categorical       Customer's        May be encoded
                                      country           before use in a
                                                        model
  -----------------------------------------------------------------------

## 3. Engineered Customer-Level Features

  ------------------------------------------------------------------------
  Feature            Suggested type    Definition        Interpretation
  ------------------ ----------------- ----------------- -----------------
  Recency            Integer / numeric Difference        Lower values
                                       between a defined generally
                                       reference date    indicate a more
                                       and the           recent purchase
                                       customer's latest 
                                       valid purchase    
                                       date              

  Frequency          Integer           Number of valid   Higher values
                                       invoices or       indicate more
                                       purchase          frequent
                                       occasions in the  purchasing
                                       observation       
                                       window            

  Monetary           Numeric / decimal Sum of valid      Higher values
                                       purchase value    indicate greater
                                       attributed to the historical spend
                                       customer          

  AOV                Numeric / decimal Average order     Indicates average
                                       value; commonly   spending per
                                       Monetary divided  order
                                       by valid invoice  
                                       count             

  TotalQuantity      Integer / numeric Sum of valid      Indicates
                                       purchased         purchase volume
                                       quantities        

  ProductDiversity   Integer           Number of         Indicates breadth
                                       distinct products of product
                                       purchased         interest

  Country            Categorical /     Customer country  Geographic
                     encoded numeric   associated with   descriptor;
                                       the customer      encoding depends
                                       record            on model
                                                         implementation
  ------------------------------------------------------------------------

### 3.1 Feature Definition Notes

The following choices must be explicitly recorded in the final
implementation:

-   **Recency reference date:** specify the exact reference date used in
    the calculation.
-   **Frequency unit:** specify whether Frequency counts distinct
    invoices, orders, or transaction lines.
-   **Monetary calculation:** specify whether line value is calculated
    as `Quantity × UnitPrice`, and which transaction types are included.
-   **AOV denominator:** specify the number of valid invoices used.
-   **ProductDiversity:** specify whether distinct StockCode or distinct
    Description is counted.
-   **Country aggregation:** specify how a customer with more than one
    country value is handled.
-   **Observation period:** specify the start and end dates used to
    create features.

## 4. Target Variable

  -----------------------------------------------------------------------
  Field                   Type                    Description
  ----------------------- ----------------------- -----------------------
  RepeatPurchase          Binary integer /        Target indicating
                          categorical             whether the customer
                                                  meets the project's
                                                  repeat-purchase
                                                  definition

  -----------------------------------------------------------------------

Typical encoding:

  Value   Meaning
  ------- -----------------------------------------------------
  0       Does not meet the defined repeat-purchase condition
  1       Meets the defined repeat-purchase condition

The exact rule must specify the prediction horizon and what qualifies as
a distinct repeat purchase. Do not assume that a customer with multiple
historical invoices is necessarily a positive target if the intended
task is to predict a future purchase.

## 5. Model Output Fields

The following fields may be present in prediction or dashboard output
files. Their exact names depend on the implementation.

  -----------------------------------------------------------------------
  Field / concept         Type                    Description
  ----------------------- ----------------------- -----------------------
  Predicted class         Binary / categorical    Model's predicted class
                                                  for a customer

  Repurchase probability  Decimal, 0--1           Model-estimated
                                                  probability for the
                                                  positive class, if
                                                  probability output is
                                                  available

  Customer segment        Categorical             Business segment
                                                  assigned using
                                                  prediction or
                                                  probability thresholds

  Model name              String                  Model associated with a
                                                  prediction or
                                                  evaluation result

  Evaluation metric       Numeric                 Metric value such as
                                                  accuracy, precision,
                                                  recall, F1-score, or
                                                  ROC-AUC
  -----------------------------------------------------------------------

## 6. Data Quality Considerations

-   CustomerID may be missing; do not treat a missing identifier as a
    single real customer.
-   InvoiceNo may identify cancellations or adjustments; confirm the
    source convention before filtering.
-   Quantity may be negative for returns.
-   UnitPrice may contain zero or negative values.
-   Description may be missing or inconsistent.
-   Duplicate invoice lines should be investigated before removal.
-   Extreme values should be investigated and handled using documented
    business rules.
-   Date parsing and timezone assumptions should be consistent.

## 7. Privacy and Data Handling

Customer identifiers should be treated as data identifiers, not as
business-facing personal information. Avoid publishing raw
customer-level records or any information that could identify
individuals. For a public repository, provide only the data necessary
for reproducibility and ensure the dataset's license and redistribution
conditions are respected.
