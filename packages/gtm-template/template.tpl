___TERMS_OF_SERVICE___

By creating or modifying this file you agree to Google Tag Manager's Community
Template Gallery Developer Terms of Service available at
https://developers.google.com/tag-manager/gallery/dev-tos (or such other URL as
Google may provide), as modified from time to time.


___INFO___

{
  "type": "TAG",
  "id": "cvt_eu_consent_passport_v1",
  "version": 1,
  "securityGroups": [],
  "displayName": "EU Consent Passport v1.0 (Consent Mode v2)",
  "brand": {
    "id": "eu_consent_passport",
    "displayName": "EU Consent Passport"
  },
  "description": "Negotiates bilateral GDPR consent via window.euConsentPassport, updates Google Consent Mode v2 automatically, and triggers a clean dataLayer event if fallback to a legacy banner is needed.",
  "categories": [
    "TAG_MANAGEMENT",
    "ANALYTICS",
    "ADVERTISING"
  ],
  "containerContexts": [
    "WEB"
  ]
}


___TEMPLATE_PARAMETERS___

[
  {
    "type": "TEXT",
    "name": "siteId",
    "displayName": "Canonical Site Domain (optional)",
    "simpleValueType": true,
    "help": "Leave blank to auto-detect from current hostname (e.g. mitienda.eu)."
  },
  {
    "type": "TEXT",
    "name": "policyVersion",
    "displayName": "Privacy / Cookie Policy Version",
    "simpleValueType": true,
    "defaultValue": "2026-01",
    "valueValidators": [
      {
        "type": "NON_EMPTY"
      }
    ]
  },
  {
    "type": "TEXT",
    "name": "policyUrl",
    "displayName": "Privacy / Cookie Policy URL",
    "simpleValueType": true,
    "defaultValue": "/cookies",
    "valueValidators": [
      {
        "type": "NON_EMPTY"
      }
    ]
  },
  {
    "type": "SELECT",
    "name": "accessModel",
    "displayName": "Access Model (EU Classification)",
    "macrosInSelect": false,
    "selectItems": [
      {
        "value": "free",
        "displayValue": "Free Access (Standard EU Site)"
      },
      {
        "value": "contextual-or-pay",
        "displayValue": "Contextual Ads or Subscription (EDPB Third Way)"
      },
      {
        "value": "consent-or-pay",
        "displayValue": "Consent or Pay (Ad-Funded Publisher)"
      }
    ],
    "simpleValueType": true,
    "defaultValue": "free"
  },
  {
    "type": "CHECKBOX",
    "name": "reqFunctional",
    "checkboxText": "Request Functional / Preferences cookies",
    "simpleValueType": true,
    "defaultValue": true
  },
  {
    "type": "CHECKBOX",
    "name": "reqAnalyticsFirstParty",
    "checkboxText": "Request First-Party / Aggregated Analytics",
    "simpleValueType": true,
    "defaultValue": true
  },
  {
    "type": "CHECKBOX",
    "name": "reqAnalyticsThirdParty",
    "checkboxText": "Request Third-Party Analytics",
    "simpleValueType": true,
    "defaultValue": false
  },
  {
    "type": "CHECKBOX",
    "name": "reqMarketingContextual",
    "checkboxText": "Request Contextual Advertising (No Cross-Site Profiling)",
    "simpleValueType": true,
    "defaultValue": false
  },
  {
    "type": "CHECKBOX",
    "name": "reqMarketingPersonalized",
    "checkboxText": "Request Personalized Advertising",
    "simpleValueType": true,
    "defaultValue": false
  },
  {
    "type": "TEXT",
    "name": "thirdPartyVendorCount",
    "displayName": "Declared Third-Party Vendor Count",
    "simpleValueType": true,
    "defaultValue": "4",
    "valueValidators": [
      {
        "type": "NON_NEGATIVE_NUMBER"
      }
    ]
  },
  {
    "type": "CHECKBOX",
    "name": "setDefaultDenied",
    "checkboxText": "Set Google Consent Mode v2 default state to 'denied' before negotiation (recommended for EU)",
    "simpleValueType": true,
    "defaultValue": true
  }
]


___SANDBOXED_JS_FOR_WEB_TEMPLATE___

const copyFromWindow = require('copyFromWindow');
const callInWindow = require('callInWindow');
const createQueue = require('createQueue');
const getUrl = require('getUrl');
const makeNumber = require('makeNumber');
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');
const log = require('logToConsole');

const dataLayerPush = createQueue('dataLayer');

if (data.setDefaultDenied) {
  setDefaultConsentState({
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
    security_storage: 'granted',
    wait_for_update: 500
  });
}

const passportSpec = copyFromWindow('euConsentPassport.spec');

if (passportSpec !== 'eu-consent-passport/1.0') {
  dataLayerPush({
    event: 'eu_consent_passport_fallback',
    eu_consent_passport_reason: 'no_agent'
  });
  data.gtmOnSuccess();
  return;
}

const siteId = data.siteId || getUrl('host');
const declaration = {
  spec: 'eu-consent-passport/1.0',
  siteId: siteId,
  policyVersion: data.policyVersion,
  policyUrl: data.policyUrl,
  accessModel: data.accessModel || 'free',
  requestedPurposes: {
    functional: !!data.reqFunctional,
    analytics: {
      firstParty: !!data.reqAnalyticsFirstParty,
      thirdParty: !!data.reqAnalyticsThirdParty
    },
    marketing: {
      contextual: !!data.reqMarketingContextual,
      personalized: !!data.reqMarketingPersonalized
    },
    legitimateInterestClaimed: false
  },
  thirdPartyVendorCount: makeNumber(data.thirdPartyVendorCount) || 0,
  source: 'native_sdk'
};

const promise = callInWindow('euConsentPassport.negotiate', declaration);

if (promise && typeof promise.then === 'function') {
  promise.then(
    function (res) {
      if (res && res.status === 'resolved' && res.googleConsentModeV2) {
        updateConsentState(res.googleConsentModeV2);
        dataLayerPush({
          event: 'eu_consent_passport_resolved',
          eu_consent_passport_decision: res.decision,
          eu_consent_passport_receipt: res.receipt
        });
      } else {
        dataLayerPush({
          event: 'eu_consent_passport_fallback',
          eu_consent_passport_reason: (res && res.status) || 'not_configured'
        });
      }
      data.gtmOnSuccess();
    },
    function (err) {
      log('EU Consent Passport negotiation error:', err);
      dataLayerPush({
        event: 'eu_consent_passport_fallback',
        eu_consent_passport_reason: 'negotiation_error'
      });
      data.gtmOnSuccess();
    }
  );
} else {
  dataLayerPush({
    event: 'eu_consent_passport_fallback',
    eu_consent_passport_reason: 'invalid_agent'
  });
  data.gtmOnSuccess();
}


___WEB_PERMISSIONS___

[
  {
    "instance": {
      "key": {
        "publicId": "access_globals",
        "versionId": "1"
      },
      "param": [
        {
          "key": "keys",
          "value": {
            "type": 2,
            "listItem": [
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "key" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" },
                  { "type": 1, "string": "execute" }
                ],
                "mapValue": [
                  { "type": 1, "string": "euConsentPassport.spec" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": false },
                  { "type": 8, "boolean": false }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "key" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" },
                  { "type": 1, "string": "execute" }
                ],
                "mapValue": [
                  { "type": 1, "string": "euConsentPassport.negotiate" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": false },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "key" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" },
                  { "type": 1, "string": "execute" }
                ],
                "mapValue": [
                  { "type": 1, "string": "dataLayer" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": false }
                ]
              }
            ]
          }
        }
      ]
    },
    "clientAnnotations": {
      "isEditedByUser": true
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": {
        "publicId": "access_consent",
        "versionId": "1"
      },
      "param": [
        {
          "key": "consentTypes",
          "value": {
            "type": 2,
            "listItem": [
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "ad_storage" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "ad_user_data" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "ad_personalization" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "analytics_storage" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "functionality_storage" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "personalization_storage" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  { "type": 1, "string": "consentType" },
                  { "type": 1, "string": "read" },
                  { "type": 1, "string": "write" }
                ],
                "mapValue": [
                  { "type": 1, "string": "security_storage" },
                  { "type": 8, "boolean": true },
                  { "type": 8, "boolean": true }
                ]
              }
            ]
          }
        }
      ]
    },
    "clientAnnotations": {
      "isEditedByUser": true
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": {
        "publicId": "get_url",
        "versionId": "1"
      },
      "param": [
        {
          "key": "urlParts",
          "value": {
            "type": 1,
            "string": "host"
          }
        }
      ]
    },
    "clientAnnotations": {
      "isEditedByUser": true
    },
    "isRequired": true
  },
  {
    "instance": {
      "key": {
        "publicId": "logging",
        "versionId": "1"
      },
      "param": [
        {
          "key": "environments",
          "value": {
            "type": 1,
            "string": "debug"
          }
        }
      ]
    },
    "clientAnnotations": {
      "isEditedByUser": true
    },
    "isRequired": true
  }
]


___TESTS___

scenarios: []


___NOTES___

EU Consent Passport v1.0 official Google Tag Manager Web Template.
Trigger this tag on "Consent Initialization - All Pages" so default denied states and
Passport negotiation resolve before marketing or analytics tags fire.
