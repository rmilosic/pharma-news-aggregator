# AWS IAM Setup for GitHub Actions

## 1. Create OIDC Provider (One-time setup)

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1 \
  --thumbprint-list 1c58a3a8518e8759bf075b76b750d4f2df264fcd \
  --client-id-list sts.amazonaws.com
```

## 2. Create IAM Role

Replace `YOUR_GITHUB_USERNAME` and `ACCOUNT_ID` in `iam-policy.json`, then run:

```bash
# Create the role
aws iam create-role \
  --role-name GitHubActionsCDKRole \
  --assume-role-policy-document file://iam-policy.json

# Attach CDK permissions
aws iam attach-role-policy \
  --role-name GitHubActionsCDKRole \
  --policy-arn arn:aws:iam::aws:policy/PowerUserAccess

# Create and attach DynamoDB permissions
aws iam put-role-policy \
  --role-name GitHubActionsCDKRole \
  --policy-name DynamoDBAccess \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": [
          "dynamodb:*"
        ],
        "Resource": "*"
      }
    ]
  }'
```

## 3. Get Role ARN

```bash
aws iam get-role --role-name GitHubActionsCDKRole --query 'Role.Arn' --output text
```

## 4. GitHub Repository Settings

1. Go to your GitHub repository settings
2. Navigate to Secrets and variables → Actions
3. Add the following secrets:
   - `AWS_ROLE_ARN`: The ARN from step 3

4. Add the following variables:
   - `AWS_REGION`: `eu-central-1` (or your preferred region)

## 5. Environment Protection Rules (Optional but recommended)

Set up environment protection rules for `staging` and `production` environments:
1. Go to Settings → Environments
2. Create environments: `dev`, `staging`, `production`
3. Add protection rules for `production` (require reviewers)