import os
import json
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

# Configure Gemini API
GENAI_API_KEY = os.getenv("GENAI_API_KEY")
if not GENAI_API_KEY:
    raise ValueError("GENAI_API_KEY not found in environment variables")

genai.configure(api_key=GENAI_API_KEY)

def analizar_boleta(file_path: str):
    """
    Extracts data from a PDF invoice using Gemini 1.5 Flash.
    """
    model = genai.GenerativeModel('gemini-flash-latest')
    
    # Upload the file to Gemini
    sample_file = genai.upload_file(path=file_path)
    
    prompt = """
    Analiza este documento de boleta o factura Chilena de manera exhaustiva.
    Extrae TODA la información disponible y devuélvela exclusivamente en formato JSON válido.
    
    Esquema requerido:
    {
      "emisor": {
        "nombre": "Nombre o Razón Social",
        "rut": "RUT del emisor",
        "direccion": "Dirección completa"
      },
      "receptor": {
        "nombre": "Nombre del cliente",
        "rut": "RUT del cliente"
      },
      "documento": {
        "id": "Número o folio",
        "tipo": "Boleta / Factura",
        "fecha": "dd/mm/aaaa",
        "moneda": "CLP / USD / etc",
        "metodo_pago": "Efectivo/Tarjeta/Transferencia"
      },
      "items": [
        {
          "descripcion": "Descripción del producto o servicio",
          "cantidad": 0,
          "precio_unitario": 0,
          "subtotal": 0
        }
      ],
      "totales": {
        "neto": 0,
        "iva": 0,
        "total": 0
      }
    }
    
    Reglas críticas:
    - Los montos deben ser números (int o float) sin separadores de miles.
    - Si un dato no está presente, usa null.
    - No inventes información.
    - No incluyas texto adicional ni markdown.
    """
    
    try:
        response = model.generate_content([sample_file, prompt])
        text_response = response.text.strip()
        
        # Robust JSON cleaning
        if "{" in text_response and "}" in text_response:
            start_index = text_response.find("{")
            end_index = text_response.rfind("}") + 1
            json_str = text_response[start_index:end_index]
            return json.loads(json_str)
        else:
            raise ValueError("No se encontró JSON válido en la respuesta")
            
    except Exception as e:
        error_msg = str(e)
        print(f"Error en Gemini Service: {error_msg}")
        
        # Determine a user-friendly error
        if "429" in error_msg or "quota" in error_msg.lower():
            display_error = "Cuota de API excedida (límite alcanzado)"
        elif "404" in error_msg:
            display_error = "Modelo no encontrado o no disponible"
        else:
            display_error = f"Error: {error_msg[:50]}..."
            
        return {
            "emisor": {"nombre": display_error, "rut": "Error", "direccion": "Error"},
            "receptor": {"nombre": "Error", "rut": "Error"},
            "documento": {"id": "Error", "tipo": "Error", "fecha": "Error", "moneda": "CLP", "metodo_pago": "Error"},
            "items": [],
            "totales": {"neto": 0, "iva": 0, "total": 0}
        }

