import google.generativeai as genai
from google.api_core import exceptions
from cryptography.fernet import Fernet
from django.conf import settings

# Initialize Fernet with the key from settings
fernet = Fernet(settings.FERNET_KEY.encode())

def validate_gemini_key(api_key: str) -> bool:
    """
    Attempts to list models to verify if the API key is valid.
    Returns True if valid, False otherwise.
    """
    try:
        genai.configure(api_key=api_key)
        # Attempt a simple API call
        for model in genai.list_models():
            return True  # If we can list models, the key is valid
    except exceptions.Unauthenticated:
        print("Error: The provided API key is invalid.")
        return False
    except exceptions.InvalidArgument:
        print("Error: Invalid arguments or poorly formatted key.")
        return False
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
        return False
    return False


def encrypt_api_key(api_key: str) -> str:
    """Encrypt the API key using Fernet"""
    return fernet.encrypt(api_key.encode()).decode()


def decrypt_api_key(encrypted_key: str) -> str:
    """Decrypt the API key using Fernet"""
    return fernet.decrypt(encrypted_key.encode()).decode()