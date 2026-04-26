import pandas as pd
import numpy as np
import xgboost as xgb
from sklearn.model_selection import train_test_split

print("1. Generating synthetic hydrogeological data...")
np.random.seed(42)
n_samples = 1000

# Generate random pipe features
age = np.random.randint(1, 80, n_samples)
material = np.random.choice(['Cast Iron', 'HDPE'], n_samples)
subsidence = np.random.uniform(-15.0, 2.0, n_samples)
pressure = np.random.uniform(20.0, 100.0, n_samples)
corrosivity = np.random.uniform(1.0, 10.0, n_samples)
distortion = np.random.uniform(0.0, 5.0, n_samples)

df = pd.DataFrame({
    'age': age,
    'material_is_hdpe': [1 if m == 'HDPE' else 0 for m in material], # 0 = Cast Iron, 1 = HDPE
    'subsidence': subsidence,
    'pressure': pressure,
    'corrosivity': corrosivity,
    'distortion': distortion
})

# Create the Target Variable (Burst = 1, Safe = 0) based on our physics rules
# Add some random noise so the model actually has to learn
probabilities = np.zeros(n_samples)

# Cast Iron Physics
mask_ci = df['material_is_hdpe'] == 0
probabilities[mask_ci] += (df['age'][mask_ci] / 80) * 0.4
probabilities[mask_ci] += (df['corrosivity'][mask_ci] / 10) * 0.3
probabilities[mask_ci] += (df['distortion'][mask_ci] / 5) * 0.3

# HDPE Physics
mask_hdpe = df['material_is_hdpe'] == 1
probabilities[mask_hdpe] += (df['pressure'][mask_hdpe] / 100) * 0.5
probabilities[mask_hdpe] += (np.abs(df['subsidence'][mask_hdpe]) / 15) * 0.5

# Convert probabilities to binary outcomes
df['target'] = np.random.binomial(1, np.clip(probabilities, 0, 1))

print("2. Training XGBoost Model...")
X = df.drop('target', axis=1)
y = df['target']
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)

model = xgb.XGBClassifier(n_estimators=100, max_depth=4, learning_rate=0.1)
model.fit(X_train, y_train)

print(f"Model Accuracy on Test Set: {model.score(X_test, y_test):.2f}")

print("3. Saving Model...")
model.save_model('vidra_xgboost.json')
print("Done! 'vidra_xgboost.json' is ready to upload.")