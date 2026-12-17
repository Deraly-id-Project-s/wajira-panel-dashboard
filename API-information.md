POST {{url}}/wapi/finance/cash-flow
request body:
{                                                    
      "company_id": 1,                                   
      "date": "2026-10-10",                              
      "note": "Kas harian pembayaran operasional kantor",
      "has_liability": true,
      "due_date": "2027-01-01",
      "cash_flow_cashes": [                              
        {                                                
          "cash_id": 1,                                  
          "amount": 1500000.00,                          
          "amount_original": 1500000.00,                 
          "type": "debet"                                
        },                                               
        {                                                
          "cash_id": 2,                                  
          "amount": 500000.00,                           
          "amount_original": 500000.00,                  
          "type": "credit"                               
        }                                                
      ]                                                  
    }      

response:
{
    "status": true,
    "message": "Cash Flow created successfully",
    "errors": null,
    "data": {
        "id": 2,
        "uuid": "820caba3-44ec-4cd3-a4b3-a952d2b53c63",
        "company_id": 1,
        "flow_type": "normal",
        "unit_transaction_billing_id": null,
        "sparepart_transaction_billing_id": null,
        "goods_transaction_billing_id": null,
        "driver_cash_advance_billing_id": null,
        "do_invoice_billing_id": null,
        "cash_liability_id": null,
        "has_liability": true,
        "transaction_of": "other",
        "transaction_type": "debet",
        "code": "TRX2026121700002",
        "date": "2026-10-09T17:00:00.000000Z",
        "note": "Kas harian pembayaran operasional kantor",
        "payment_proof": null,
        "is_paid": false,
        "is_valid": false,
        "is_posted": false,
        "is_update_request": false,
        "is_update_approve": false,
        "created_at": "2026-12-17T13:14:37.000000Z",
        "updated_at": "2026-12-17T13:14:37.000000Z",
        "remaining_payment": 2000000,
        "cash_position": {
            "debet_idr_total": 1500000,
            "credit_idr_total": 500000,
            "debet_usd_total": 0,
            "credit_usd_total": 0
        },
        "last_payment_at": null,
        "is_ballanced": false,
        "is_usd_transaction": false,
        "cash_flow_cashes": [
            {
                "id": 3,
                "cash_flow_id": 2,
                "cash_id": 1,
                "amount": 1500000,
                "amount_original": 1500000,
                "type": "debet",
                "created_at": "2026-12-17T13:14:37.000000Z",
                "updated_at": "2026-12-17T13:14:37.000000Z",
                "cash": {
                    "id": 1,
                    "uuid": "64fed160-21dc-4335-861e-ab8a491b4e29",
                    "company_id": 1,
                    "account_id": null,
                    "code": "cash_idr",
                    "currency_type": "idr",
                    "cash_name": "Cash IDR",
                    "description": "Kas cash_idr PT Wajira Morindo",
                    "amount": 0,
                    "type": "cash",
                    "created_at": "2026-12-17T13:10:21.000000Z",
                    "updated_at": "2026-12-17T13:10:21.000000Z"
                }
            },
            {
                "id": 4,
                "cash_flow_id": 2,
                "cash_id": 2,
                "amount": 500000,
                "amount_original": 500000,
                "type": "credit",
                "created_at": "2026-12-17T13:14:37.000000Z",
                "updated_at": "2026-12-17T13:14:37.000000Z",
                "cash": {
                    "id": 2,
                    "uuid": "c58fcfa6-5e0f-4c19-bce9-39c7bb02a1cd",
                    "company_id": 1,
                    "account_id": null,
                    "code": "bca_idr",
                    "currency_type": "idr",
                    "cash_name": "BCA IDR",
                    "description": "Kas bca_idr PT Wajira Morindo",
                    "amount": 0,
                    "type": "bank",
                    "created_at": "2026-12-17T13:10:21.000000Z",
                    "updated_at": "2026-12-17T13:10:21.000000Z"
                }
            }
        ],
        "company": {
            "id": 1,
            "uuid": "6ddda02a-aab4-4db8-92f1-d7c0d14026bd",
            "slug": "wajira-morindo",
            "code": "1",
            "description": "PT Wajira Morindo",
            "type": "office",
            "created_at": "2026-12-17T13:10:21.000000Z",
            "updated_at": "2026-12-17T13:10:21.000000Z",
            "name": "PT Wajira Morindo"
        },
        "cash_liability": {
            "id": 2,
            "uuid": "b9797c40-6bc7-436f-ae43-7ecee618d381",
            "code": "CL-20261217-0002",
            "cash_flow_id": 2,
            "last_payment_at": null,
            "due_date": "2026-12-31T17:00:00.000000Z",
            "is_paid": false,
            "created_at": "2026-12-17T13:14:37.000000Z",
            "updated_at": "2026-12-17T13:14:37.000000Z"
        },
        "liability_reference": null
    }
}   

request body:
{                                                    
      "company_id": 1,                                   
      "date": "2026-10-10",                              
      "note": "Kas harian dengan tanda hutang",
      "flow_type": "liability_payment",
      "cash_liability_id": 1, 
      "cash_flow_cashes": [                                                                             
        {                                                
          "cash_id": 2,                                  
          "amount": 500000.00,                           
          "amount_original": 500000.00,                  
          "type": "credit"                               
        }                                                
      ]                                                  
    }      
    
response:
{
    "status": true,
    "message": "Cash Flow created successfully",
    "errors": null,
    "data": {
        "id": 3,
        "uuid": "6c573b29-5301-4ad5-8a9c-718cd53a89e5",
        "company_id": 1,
        "flow_type": "liability_payment",
        "unit_transaction_billing_id": null,
        "sparepart_transaction_billing_id": null,
        "goods_transaction_billing_id": null,
        "driver_cash_advance_billing_id": null,
        "do_invoice_billing_id": null,
        "cash_liability_id": 1,
        "has_liability": false,
        "transaction_of": "other",
        "transaction_type": "credit",
        "code": "TRX2026121700003",
        "date": "2026-10-09T17:00:00.000000Z",
        "note": "Kas harian dengan tanda hutang",
        "payment_proof": null,
        "is_paid": false,
        "is_valid": false,
        "is_posted": false,
        "is_update_request": false,
        "is_update_approve": false,
        "created_at": "2026-12-17T13:15:31.000000Z",
        "updated_at": "2026-12-17T13:15:31.000000Z",
        "remaining_payment": 500000,
        "cash_position": {
            "debet_idr_total": 0,
            "credit_idr_total": 500000,
            "debet_usd_total": 0,
            "credit_usd_total": 0
        },
        "last_payment_at": null,
        "is_ballanced": false,
        "is_usd_transaction": false,
        "cash_flow_cashes": [
            {
                "id": 5,
                "cash_flow_id": 3,
                "cash_id": 2,
                "amount": 500000,
                "amount_original": 500000,
                "type": "credit",
                "created_at": "2026-12-17T13:15:31.000000Z",
                "updated_at": "2026-12-17T13:15:31.000000Z",
                "cash": {
                    "id": 2,
                    "uuid": "c58fcfa6-5e0f-4c19-bce9-39c7bb02a1cd",
                    "company_id": 1,
                    "account_id": null,
                    "code": "bca_idr",
                    "currency_type": "idr",
                    "cash_name": "BCA IDR",
                    "description": "Kas bca_idr PT Wajira Morindo",
                    "amount": 0,
                    "type": "bank",
                    "created_at": "2026-12-17T13:10:21.000000Z",
                    "updated_at": "2026-12-17T13:10:21.000000Z"
                }
            }
        ],
        "company": {
            "id": 1,
            "uuid": "6ddda02a-aab4-4db8-92f1-d7c0d14026bd",
            "slug": "wajira-morindo",
            "code": "1",
            "description": "PT Wajira Morindo",
            "type": "office",
            "created_at": "2026-12-17T13:10:21.000000Z",
            "updated_at": "2026-12-17T13:10:21.000000Z",
            "name": "PT Wajira Morindo"
        },
        "cash_liability": null,
        "liability_reference": {
            "id": 1,
            "uuid": "8d328785-4c43-48a4-951a-c318e3aa3fff",
            "code": "CL-20261217-0001",
            "cash_flow_id": 1,
            "last_payment_at": "2026-10-09T17:00:00.000000Z",
            "due_date": "2026-12-31T17:00:00.000000Z",
            "is_paid": false,
            "created_at": "2026-12-17T13:11:46.000000Z",
            "updated_at": "2026-12-17T13:15:31.000000Z"
        }
    }
}

FITUR HUTANG {{url}}/wapi/finance/cash-liability?transaction_type=payable

FITUR PIUTANG {{url}}/wapi/finance/cash-liability?transaction_type=receivable

{
    "status": true,
    "message": "Cash liabilities retrieved successfully",
    "errors": null,
    "data": {
        "current_page": 1,
        "data": [
            {
                "id": 2,
                "uuid": "b9797c40-6bc7-436f-ae43-7ecee618d381",
                "code": "CL-20261217-0002",
                "cash_flow_id": 2,
                "last_payment_at": null,
                "due_date": "2026-12-31T17:00:00.000000Z",
                "is_paid": false,
                "created_at": "2026-12-17T13:14:37.000000Z",
                "transaction_type": "payable",
                "principal_amount": 2000000,
                "total_paid": 0,
                "remaining_amount": 2000000,
                "paid_percentage": 0,
                "cash_flow": {
                    "id": 2,
                    "uuid": "820caba3-44ec-4cd3-a4b3-a952d2b53c63",
                    "company_id": 1,
                    "code": "TRX2026121700002",
                    "transaction_type": "debet",
                    "date": "2026-10-09T17:00:00.000000Z",
                    "note": "Kas harian pembayaran operasional kantor",
                    "is_paid": false,
                    "remaining_payment": 2000000,
                    "cash_position": {
                        "debet_idr_total": 1500000,
                        "credit_idr_total": 500000,
                        "debet_usd_total": 0,
                        "credit_usd_total": 0
                    },
                    "last_payment_at": null,
                    "is_ballanced": false,
                    "is_usd_transaction": false
                }
            },
            {
                "id": 1,
                "uuid": "8d328785-4c43-48a4-951a-c318e3aa3fff",
                "code": "CL-20261217-0001",
                "cash_flow_id": 1,
                "last_payment_at": "2026-10-09T17:00:00.000000Z",
                "due_date": "2026-12-31T17:00:00.000000Z",
                "is_paid": false,
                "created_at": "2026-12-17T13:11:46.000000Z",
                "transaction_type": "payable",
                "principal_amount": 2000000,
                "total_paid": 500000,
                "remaining_amount": 1500000,
                "paid_percentage": 25,
                "cash_flow": {
                    "id": 1,
                    "uuid": "a512af42-88a6-4323-a0f9-899f0addc6b5",
                    "company_id": 1,
                    "code": "TRX2026121700001",
                    "transaction_type": "debet",
                    "date": "2026-10-09T17:00:00.000000Z",
                    "note": "Kas harian pembayaran operasional kantor",
                    "is_paid": false,
                    "remaining_payment": 2000000,
                    "cash_position": {
                        "debet_idr_total": 1500000,
                        "credit_idr_total": 500000,
                        "debet_usd_total": 0,
                        "credit_usd_total": 0
                    },
                    "last_payment_at": null,
                    "is_ballanced": false,
                    "is_usd_transaction": false
                }
            }
        ],
        "first_page_url": "http://localhost:8000/wapi/finance/cash-liability?page=1",
        "from": 1,
        "last_page": 1,
        "last_page_url": "http://localhost:8000/wapi/finance/cash-liability?page=1",
        "links": [
            {
                "url": null,
                "label": "&laquo; Previous",
                "active": false
            },
            {
                "url": "http://localhost:8000/wapi/finance/cash-liability?page=1",
                "label": "1",
                "active": true
            },
            {
                "url": null,
                "label": "Next &raquo;",
                "active": false
            }
        ],
        "next_page_url": null,
        "path": "http://localhost:8000/wapi/finance/cash-liability",
        "per_page": 10,
        "prev_page_url": null,
        "to": 2,
        "total": 2
    }
}
