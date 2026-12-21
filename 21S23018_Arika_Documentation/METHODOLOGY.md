# Methodology

## 1. Project Overview

This project develops and evaluates predictive models for customer
repurchase behavior using the Online Retail transaction dataset. The
objective is to transform historical transaction records into
customer-level behavioral features, predict whether a customer is likely
to make a repeat purchase, and translate model outputs into actionable
customer-retention insights for a digital retail business.

The project combines data understanding, data cleaning, customer-level
feature engineering, supervised model development, model evaluation,
customer segmentation, and business interpretation.

> **Reproducibility note:** This document describes the intended
> analytical workflow. Exact filtering thresholds, feature calculation
> windows, target-label rules, train/test split settings, model
> hyperparameters, and final metric values must be taken from the
> executed notebooks/scripts and actual output files. Do not treat
> illustrative descriptions here as evidence that a particular setting
> was used.

## 2. Research and Analytical Workflow

The end-to-end workflow is:

1.  Obtain and inspect the Online Retail dataset.
2.  Understand the transaction schema and data quality.
3.  Clean transaction records using documented business rules.
4.  Construct customer-level features.
5.  Define the repurchase target.
6.  Split data into training and testing sets using a leakage-aware
    strategy.
7.  Train candidate Machine Learning and Deep Learning models.
8.  Evaluate and compare model performance.
9.  Generate customer-level predictions and business segments.
10. Present findings in the dashboard and formulate retention
    recommendations.

### 2.1 Dataset Understanding

The project uses the Online Retail dataset distributed by the UCI
Machine Learning Repository. The original data contains retail
invoice-line records, including invoice identifiers, product
descriptions, quantities, invoice dates, unit prices, customer
identifiers, and country.

The unit of observation in the source data is a transaction line, not
necessarily an individual customer. Therefore, customer-level
aggregation is required before customer repurchase behavior can be
modeled.

### 2.2 Data Preprocessing

Preprocessing should preserve the raw source data and produce a separate
cleaned dataset. Each rule should be recorded in a preprocessing audit,
including the number of records before and after the rule and the reason
for applying it.

The following checks are relevant to this dataset:

-   **Missing values:** inspect missing CustomerID, Description, and
    other fields. Customer-level supervised modeling generally requires
    a usable customer identifier. Do not automatically impute a missing
    CustomerID as a real customer.
-   **Cancelled invoices:** inspect invoice identifiers and cancellation
    indicators. Exclude cancelled transactions from valid-purchase
    calculations when that is the selected business rule.
-   **Returns and negative quantities:** identify return transactions
    and decide whether to exclude them from purchase-frequency and
    quantity calculations or represent them separately.
-   **Invalid prices and quantities:** inspect zero or negative
    UnitPrice and Quantity values and apply documented rules.
-   **Duplicate records:** identify exact duplicate transaction lines
    and remove them only according to a clearly stated rule.
-   **Outliers:** inspect unusually large quantities, prices, or invoice
    values. Use a justified rule and record its impact rather than
    removing observations solely because they are extreme.
-   **Data types:** parse InvoiceDate as a date/time value and ensure
    numeric fields are numeric.
-   **Consistency:** check whether invoice, customer, product, and
    country fields use consistent formats.

The actual project should report the number of rows removed or retained
at each stage. If a rule was not applied in the executed pipeline, it
should not be described as an implemented operation in the final report.

### 2.3 Feature Engineering

The cleaned transaction-line data is transformed into a customer-level
analytical table. The features recorded for this project include:

  -----------------------------------------------------------------------
  Feature                             General interpretation
  ----------------------------------- -----------------------------------
  Recency                             Time elapsed since the customer's
                                      most recent purchase, measured
                                      relative to a defined reference
                                      date

  Frequency                           Number of purchases or invoices
                                      attributed to the customer within
                                      the defined observation period

  Monetary                            Total monetary value of the
                                      customer's purchases within the
                                      defined observation period

  AOV                                 Average order value, typically
                                      Monetary divided by the number of
                                      valid orders

  TotalQuantity                       Total quantity purchased by the
                                      customer

  ProductDiversity                    Number of distinct products
                                      purchased by the customer

  Country                             Customer's country, represented in
                                      a model-compatible form if included
  -----------------------------------------------------------------------

The exact aggregation definitions must be consistent throughout the
project. In particular, Frequency should be explicitly defined as
invoice count or transaction count; these are not interchangeable.
ProductDiversity should specify whether distinct stock codes or
normalized product descriptions are counted.

### 2.4 Target Variable: RepeatPurchase

The supervised target represents whether a customer makes a repeat
purchase under the project's operational definition.

A binary target is commonly represented as:

-   `1`: repeat purchase.
-   `0`: no repeat purchase under the defined observation and prediction
    windows.

The target definition must state: - the observation window used to
calculate customer features; - the prediction window used to identify a
subsequent purchase; - the minimum number of distinct purchase occasions
that qualifies as a repeat purchase; - how customers without a valid
CustomerID or sufficient history are handled.

These details are essential because a target derived from the same time
period as the input features can create target leakage. The target
should represent future behavior relative to the features, not
information already included in them.

### 2.5 Train-Test Design and Leakage Prevention

Training and testing must be separated before any operation that learns
from the data, such as fitting encoders, imputers, scalers, feature
selectors, or model parameters.

For customer repurchase prediction, a time-aware split is preferable
when the target represents future purchases. A customer-level grouped
split may be considered where the research objective requires evaluating
generalization to unseen customers. The selected strategy should match
the intended business use and be documented.

Important safeguards: - Do not use future transaction information to
calculate historical features. - Fit preprocessing transformations on
training data only, then apply them to validation/test data. - Keep the
target out of the feature matrix. - Avoid using customer identifiers as
predictive features unless there is a justified and leakage-safe
reason. - Apply the same feature definitions to training data and
dashboard inference data.

### 2.6 Model Development

The project compares four model families:

1.  Random Forest
2.  Multilayer Perceptron (MLP)
3.  One-dimensional Convolutional Neural Network (1D CNN)
4.  Long Short-Term Memory network (LSTM)

The models should be trained using the same target definition and
comparable data partitions. Deep Learning models may require scaling and
reshaping of input data. The exact architecture and hyperparameters
should be reported from the implementation rather than inferred from the
model name.

### 2.7 Model Evaluation

For a binary classification task, report metrics that describe both
overall correctness and the ability to identify repeat-purchase
customers:

-   Accuracy
-   Precision
-   Recall
-   F1-score
-   ROC-AUC, when probability scores and both classes are available
-   Confusion matrix

Accuracy alone may be misleading when the target classes are imbalanced.
Precision and recall should be interpreted in relation to the business
cost of false-positive and false-negative predictions.

If class imbalance handling, threshold tuning, cross-validation, or
probability calibration is used, document the method and ensure it is
performed without using test data to tune the model.

### 2.8 Customer Segmentation and Business Interpretation

Predicted probabilities or predicted classes can be translated into
operational customer groups. The project uses business labels such as:

-   **High Retention Risk:** customers identified as having a relatively
    low likelihood of repeat purchase or a high risk of not returning.
-   **Medium Risk:** customers whose predicted behavior falls between
    the defined risk thresholds.
-   **High Repeat Likelihood:** customers with a relatively high
    predicted likelihood of repeat purchase.

The numerical probability thresholds and exact assignment rules must be
taken from the implementation. These labels are business
interpretations, not independent ground-truth classes.

### 2.9 Dashboard and Decision Support

The dashboard presents prepared analytical outputs, including business
overview, model performance, customer segmentation, scenario simulation,
and business recommendations, to the extent those data are present in
the dashboard's `data.json`.

The dashboard is a presentation and decision-support layer. If it reads
precomputed results from JSON, it should not be described as retraining
the models on every page load.

## 3. Reproducibility Checklist

Before publishing the project, verify and document:

-   Dataset source, version, and access date.
-   Number of raw and cleaned records.
-   Every preprocessing rule and its record impact.
-   Reference date and feature calculation period.
-   Exact RepeatPurchase labeling rule and prediction horizon.
-   Feature list and categorical encoding method.
-   Train/validation/test split strategy and random seed, if applicable.
-   Model architectures and hyperparameters.
-   Class-imbalance strategy, if any.
-   Evaluation metrics and the source output file for each value.
-   Segmentation thresholds.
-   Dashboard JSON schema and update procedure.

## 4. Limitations

-   Historical transaction patterns do not guarantee future customer
    behavior.
-   Results depend on the dataset period, data quality, target
    definition, and validation strategy.
-   A customer-level dataset derived from one retail dataset may not
    generalize to every retail business.
-   Predictive association does not establish that a particular
    marketing action causes repurchase.
-   Business segments should be validated with business stakeholders
    before operational deployment.
