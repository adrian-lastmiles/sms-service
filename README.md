# SMS Service

A microservice for sending SMS messages using multiple providers with failover support. This service provides a unified interface for sending SMS messages through various providers, with automatic failover if the primary provider fails.

## Features

- **Multiple Provider Support**: Easily integrate with multiple SMS providers (Twilio, Kavenegar, Payam-Resan, Faraz SMS, etc.)
- **Automatic Failover**: Automatically retries with the next available provider if one fails
- **API Key Authentication**: Secure access control with API key authentication
- **Simple API**: Easy-to-use RESTful API for sending SMS and OTP messages
- **Provider Management**: Dynamically manage SMS providers at runtime
- **Detailed Logging**: Comprehensive logging for monitoring and debugging
- **Scalable**: Built with Node.js and Express for high performance
- **Docker and Dokku** deployment ready
- **Comprehensive logging** with Winston
- **Unit tests** with Jest
- **Database Storage**: All messages and API keys are stored in MySQL
- **Admin Tools**: CLI for managing API keys and service configuration

## Prerequisites

- Node.js (v14+)
- MySQL (v8.0+)
- Docker and Docker Compose (for containerized deployment)
- Dokku (for deployment to your server)

## Getting Started

### Local Development

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd sms-service
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
4. Update the `.env` file with your MySQL credentials.

5. Create the MySQL database:

   ```sql
   CREATE DATABASE sms_service;
   ```

6. Start the application:
   ```bash
   npm run dev
   ```

### Using Docker Compose

1. Start the service with Docker Compose:

   ```bash
   docker-compose up -d
   ```

2. The service will be available at http://localhost:3000

## Authentication

All API endpoints require authentication using an API key. Include the API key in the `X-API-Key` header with each request.

### Managing API Keys

Use the included CLI tool to manage API keys:

```bash
# Generate a new API key
node scripts/manage-api-keys.js generate -i SERVICE_ID -n "Service Name" -d "Description" -e 30

# List all API keys
node scripts/manage-api-keys.js list

# Revoke an API key
node scripts/manage-api-keys.js revoke SERVICE_ID
```

## API Endpoints

### Send SMS

- **URL:** `/api/v1/sms/send`
- **Method:** `POST`
- **Headers:**
  - `X-API-Key: your_api_key_here`
- **Request Body:**
  ```json
  {
    "to": "+1234567890",
    "message": "Hello, this is a test message",
    "from": "SERVICE_NAME",
    "serviceId": "your-service-id"
  }
  ```
- **Response:**
  ```json
  {
    "status": "success",
    "data": {
      "id": 1,
      "serviceId": "your-service-id",
      "provider": "twilio",
      "from": "SERVICE_NAME",
      "to": "+1234567890",
      "message": "Hello, this is a test message",
      "status": "sent",
      "messageId": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "createdAt": "2023-01-01T12:00:00.000Z"
    }
  }
  ```

### Send OTP

- **URL:** `/api/v1/sms/otp`
- **Method:** `POST`
- **Headers:**
  - `X-API-Key: your_api_key_here`
- **Request Body:**
  ```json
  {
    "to": "+1234567890",
    "otp": "123456",
    "serviceId": "your-service-id"
  }
  ```
- **Response:**
  ```json
  {
    "status": "success",
    "data": {
      "id": 2,
      "serviceId": "your-service-id",
      "provider": "payamresan",
      "from": "OTP",
      "to": "+1234567890",
      "isOtp": true,
      "otpLength": 6,
      "status": "sent",
      "messageId": "PR-1234567890",
      "createdAt": "2023-01-01T12:05:00.000Z"
    }
  }
  ```

### Get SMS by ID

- **URL:** `/api/v1/sms/:id`
- **Method:** `GET`
- **Headers:**
  - `X-API-Key: your_api_key_here`
- **Response:**
  ```json
  {
    "status": "success",
    "data": {
      "id": 1,
      "serviceId": "your-service-id",
      "provider": "twilio",
      "from": "SERVICE_NAME",
      "to": "+1234567890",
      "message": "Hello, this is a test message",
      "status": "delivered",
      "messageId": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "isOtp": false,
      "encoding": "GSM",
      "segments": 1,
      "cost": 0.01,
      "createdAt": "2023-01-01T12:00:00.000Z",
      "sentAt": "2023-01-01T12:00:02.000Z",
      "deliveredAt": "2023-01-01T12:00:10.000Z"
    }
  }
  ```

## Environment Variables

Create a `.env` file with the following variables:

```
# Server
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=sms_service
DB_USER=root
DB_PASSWORD=your_password

# Logging
LOG_LEVEL=info

# SMS Providers
DEFAULT_SMS_PROVIDER=twilio

# Twilio
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_FROM_NUMBER=+1234567890

# Kavenegar
KAVENEGAR_API_KEY=your_api_key
KAVENEGAR_SENDER=your_sender

# Payam-Resan
PAYAMRESAN_API_KEY=your_api_key
PAYAMRESAN_SENDER=your_sender
PAYAMRESAN_BASE_URL=https://rest.payamresan.com/rest

# Faraz SMS
FARAZSMS_API_KEY=your_api_key
FARAZSMS_LINE_NUMBER=your_line_number
FARAZSMS_PATTERN_CODE=your_pattern_code
FARAZSMS_BASE_URL=https://api.farazsms.com
```

## Faraz SMS Integration

The Faraz SMS provider (`https://farazsms.com`) sends messages through the official REST API at `https://api.farazsms.com`. Documentation is available at `https://docs.farazsms.com`.

- Simple SMS via `POST /ws/v1/sms/simple`
- Pattern / OTP SMS via `POST /ws/v1/sms/pattern`
- Account balance via `GET /ws/v1/account/balance`
- Authentication with the case-sensitive `Api-Key` header

### Configuration

1. Sign up for a Faraz SMS account at `https://farazsms.com` and get your API key and line number
2. Add the following to your `.env` file:

   ```
   FARAZSMS_API_KEY=your_api_key_here
   FARAZSMS_LINE_NUMBER=your_line_number
   FARAZSMS_PATTERN_CODE=your_pattern_code
   FARAZSMS_BASE_URL=https://api.farazsms.com
   ```

3. Optionally set `DEFAULT_SMS_PROVIDER=farazsms`
4. The provider is registered automatically when the service starts and both the API key and line number are present

## Payam-Resan Integration

The Payam-Resan provider has been added with the following features:

- Support for both regular SMS and OTP messages
- Automatic phone number normalization to E.164 format
- Comprehensive error handling and logging
- Support for delivery reports (webhook)

### Configuration

1. Sign up for a Payam-Resan account and get your API key
2. Add the following to your `.env` file:

   ```
   PAYAMRESAN_API_KEY=your_api_key_here
   PAYAMRESAN_SENDER=your_sender_name
   PAYAMRESAN_BASE_URL=https://rest.payamresan.com/rest
   ```

3. The provider will be automatically registered when the service starts

### Webhook Setup

To receive delivery reports, set up a webhook endpoint with Payam-Resan that points to:

```
POST /api/v1/webhooks/payamresan
```

The service will automatically update the status of messages when delivery reports are received.
"message": "Hello, this is a test message",
"status": "sent",
"createdAt": "2023-01-01T12:00:00.000Z",
"updatedAt": "2023-01-01T12:00:00.000Z"
}
}

````

### Get All SMS Messages
- **URL:** `/api/sms?page=1&limit=10`
- **Method:** `GET`
- **Response:**
```json
{
  "status": "success",
  "data": [
    {
      "id": 1,
      "phoneNumber": "+1234567890",
      "message": "Hello, this is a test message",
      "status": "sent",
      "createdAt": "2023-01-01T12:00:00.000Z",
      "updatedAt": "2023-01-01T12:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 1,
    "totalPages": 1
  }
}
````

## Testing

Run tests using Jest:

```bash
npm test
```

## Deployment

### Deploying to Dokku

1. On your Dokku server, create a new app:

   ```bash
   dokku apps:create sms-service
   ```

2. Create a MySQL service (if needed):

   ```bash
   dokku mysql:create sms_db
   dokku mysql:link sms_db sms-service
   ```

3. Set environment variables:

   ```bash
   dokku config:set sms-service NODE_ENV=production
   ```

4. Add a remote to your local git repository:

   ```bash
   git remote add dokku dokku@your-server:sms-service
   ```

5. Deploy by pushing to the Dokku remote:
   ```bash
   git push dokku main
   ```

## License

MIT
