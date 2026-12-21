# Model Documentation

## 1. Objective

This project evaluates Machine Learning and Deep Learning approaches for
predicting customer repurchase behavior from customer-level transaction
features.

The compared model families are:

-   Random Forest
-   Multilayer Perceptron (MLP)
-   One-dimensional Convolutional Neural Network (1D CNN)
-   Long Short-Term Memory network (LSTM)

The target is `RepeatPurchase`, a binary label whose exact operational
definition is documented in `METHODOLOGY.md`.

> **Implementation-specific note:** This document explains the model
> families and their role. It does not claim particular layer counts,
> hidden-unit sizes, optimizer settings, epochs, batch sizes, random
> seeds, or achieved scores. Insert those values from the actual
> training code and output files before treating this document as a
> complete experiment record.

## 2. Input Features

The project feature set includes the following customer-level variables,
subject to the final executed pipeline:

-   Recency
-   Frequency
-   Monetary
-   AOV
-   TotalQuantity
-   ProductDiversity
-   Country

The target variable is `RepeatPurchase`.

Preprocessing must be fitted on training data only. Numerical scaling is
generally important for neural-network models. Categorical variables
such as Country require a consistent encoding strategy. The same fitted
transformations must be reused when generating dashboard predictions.

## 3. Random Forest

### 3.1 Overview

Random Forest is an ensemble learning method that combines predictions
from multiple decision trees. Each tree is trained using a randomized
sample of the training data and a randomized subset of features at
candidate splits.

For classification, the forest combines tree-level outputs to produce a
predicted class and, where supported, class-probability estimates.

### 3.2 Role in This Project

Random Forest provides a non-linear, tree-based baseline for customer
repurchase prediction. It can model interactions between behavioral
features without requiring the same feature scaling typically needed by
neural networks.

### 3.3 Strengths

-   Captures non-linear relationships and feature interactions.
-   Handles mixed patterns in tabular customer data after appropriate
    categorical encoding.
-   Often provides a strong baseline for structured/tabular data.
-   Can provide feature-importance estimates, which should be
    interpreted cautiously.

### 3.4 Considerations

-   Large forests can require more memory and computation.
-   Default class predictions may not be optimal when classes are
    imbalanced or business error costs differ.
-   Feature-importance measures can be biased or misleading when
    features are correlated.
-   Probability estimates may require calibration if they are used as
    operational risk scores.

### 3.5 Parameters to Record

Record the actual values used for: - `n_estimators` - `max_depth` -
`min_samples_split` - `min_samples_leaf` - `max_features` -
`class_weight` - random seed - any hyperparameter-search procedure

## 4. Multilayer Perceptron (MLP)

### 4.1 Overview

A Multilayer Perceptron is a feed-forward neural network composed of an
input layer, one or more hidden layers, and an output layer. Hidden
layers apply learned weights, biases, and non-linear activation
functions to transform the input representation.

For binary classification, the output may be represented by a sigmoid
probability or by logits used with an appropriate loss function.

### 4.2 Role in This Project

MLP is used to evaluate whether a fully connected neural network can
learn non-linear relationships among customer-level behavioral features.

### 4.3 Strengths

-   Learns non-linear combinations of engineered features.
-   Can be applied to a fixed-length customer feature vector.
-   Offers flexibility in hidden-layer size and activation functions.

### 4.4 Considerations

-   Numerical features usually need scaling.
-   Performance can be sensitive to architecture, learning rate,
    regularization, and training duration.
-   Neural networks may overfit when the dataset is small or noisy.
-   Training should use a validation strategy and, where appropriate,
    early stopping.

### 4.5 Parameters to Record

Record: - number of hidden layers and units per layer; - activation
functions; - output-layer design; - loss function; - optimizer and
learning rate; - batch size and number of epochs; - dropout or other
regularization; - early-stopping settings; - random seed.

## 5. One-Dimensional Convolutional Neural Network (1D CNN)

### 5.1 Overview

A one-dimensional CNN applies convolutional filters along one dimension
of an input representation. Convolutional layers learn local patterns,
while pooling or other aggregation layers may reduce the representation
before classification.

### 5.2 Role in This Project

A 1D CNN can be evaluated as a neural architecture for learning local
patterns in an ordered feature representation. However, engineered
tabular variables such as Recency, Monetary, and Country do not
automatically form a meaningful sequence.

The project should explain why the feature ordering and tensor
representation are appropriate. If the input is merely a vector of
unrelated tabular columns, convolutional locality assumptions may not be
naturally justified.

### 5.3 Strengths

-   Learns local patterns through shared convolutional filters.
-   Can use fewer parameters than some fully connected architectures for
    suitable structured inputs.
-   Supports deeper feature representations.

### 5.4 Considerations

-   Feature order matters; arbitrary column order can make learned local
    patterns difficult to interpret.
-   Input shape and channel arrangement must be documented.
-   Scaling and consistent feature ordering are important.
-   Compare its performance against simpler tabular baselines to justify
    its use.

### 5.5 Parameters to Record

Record: - input shape and feature ordering; - number of convolutional
layers and filters; - kernel sizes and strides; - activation
functions; - pooling layers; - flattening or global pooling design; -
dense layers and dropout; - loss, optimizer, learning rate, batch size,
and epochs.

## 6. Long Short-Term Memory (LSTM)

### 6.1 Overview

LSTM is a recurrent neural-network architecture designed to model
dependencies across sequential data. Its gating mechanisms regulate
information retained, updated, or discarded over time.

### 6.2 Role in This Project

LSTM is appropriate when the model input represents an ordered sequence,
such as a customer's purchase history over successive time steps. It can
learn temporal patterns that may be relevant to future purchasing
behavior.

If the model instead receives one aggregated customer feature vector, it
should not be described as learning a purchase sequence unless the
implementation actually constructs a sequence dimension from transaction
history.

### 6.3 Strengths

-   Designed to learn patterns across ordered time steps.
-   Can represent temporal dependencies in sequential purchase behavior.
-   Supports variable temporal patterns when sequences are prepared
    consistently.

### 6.4 Considerations

-   Requires a meaningful sequence representation and a documented
    time-step definition.
-   Sequence padding, truncation, and masking may be needed.
-   Training can be more computationally demanding than tabular models.
-   Data leakage can occur if future purchases are included in the input
    sequence.
-   LSTM is not inherently superior to tree-based methods for aggregated
    tabular data.

### 6.5 Parameters to Record

Record: - sequence definition and time-step interval; - sequence
length; - input features per time step; - padding/truncation and masking
strategy; - number of LSTM layers and hidden units; - bidirectional
setting, if used; - dropout; - output head; - loss, optimizer, learning
rate, batch size, and epochs.

## 7. Evaluation Framework

All models should be evaluated on the same held-out test set or on
equivalent, explicitly documented partitions.

  -----------------------------------------------------------------------
  Metric                  Meaning                 Business interpretation
  ----------------------- ----------------------- -----------------------
  Accuracy                Proportion of all       Overall correctness;
                          predictions that are    can be misleading under
                          correct                 class imbalance

  Precision               Proportion of predicted Reliability of
                          positives that are      customers identified as
                          truly positive          likely to repurchase

  Recall                  Proportion of actual    Ability to identify
                          positives correctly     customers who will
                          identified              repurchase

  F1-score                Harmonic mean of        Balance between
                          precision and recall    precision and recall

  ROC-AUC                 Ranking ability across  Ability to distinguish
                          classification          positive and negative
                          thresholds              cases across thresholds
  -----------------------------------------------------------------------

For a positive class defined as repeat purchase, clearly state which
class is treated as positive. Include the confusion matrix and explain
false positives and false negatives in business terms.

## 8. Model Comparison and Selection

Model selection should not be based on one metric without considering
the business objective. For example:

-   If the goal is to identify as many future repeat purchasers as
    possible, recall may be important.
-   If the goal is to avoid spending retention resources on customers
    unlikely to respond, precision may be important.
-   If a balanced trade-off is required, F1-score may be useful.
-   If probabilities are used to rank customers or define risk bands,
    assess probability quality and consider calibration.

Report the actual results from `outputs/model_metrics_actual.csv` or the
corresponding authoritative output. Do not manually type scores into
this document unless they have been checked against the final experiment
output.

## 9. Experiment Record Template

Complete this table using the actual training scripts or notebooks.

  Item                                Random Forest   MLP   1D CNN   LSTM
  ----------------------------------- --------------- ----- -------- ------
  Input representation                                               
  Preprocessing                                                      
  Architecture / estimator settings                                  
  Loss function                       N/A or actual                  
  Optimizer                           N/A or actual                  
  Epochs                              N/A or actual                  
  Batch size                          N/A or actual                  
  Validation strategy                                                
  Accuracy                                                           
  Precision                                                          
  Recall                                                             
  F1-score                                                           
  ROC-AUC                                                            

## 10. Model Limitations

-   The quality of predictions depends on the validity of the target
    definition and the temporal split.
-   Models trained on historical data may be affected by changing
    customer behavior and retail conditions.
-   Model performance does not prove that a retention campaign will
    cause a customer to repurchase.
-   Feature importance and neural-network outputs should not
    automatically be interpreted as causal explanations.
-   Before deployment, test data pipelines, prediction stability,
    probability calibration, monitoring, and business impact.
