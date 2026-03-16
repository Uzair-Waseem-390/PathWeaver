import PyPDF2
import docx
import re
from io import BytesIO
from typing import Optional
import logging

logger = logging.getLogger(__name__)

def extract_text_from_pdf(pdf_file) -> Optional[str]:
    """
    Extract text from PDF file
    
    Args:
        pdf_file: PDF file object
        
    Returns:
        Extracted text as string or None if failed
    """
    try:
        # Reset file pointer to beginning
        pdf_file.seek(0)
        
        # Create PDF reader object
        pdf_reader = PyPDF2.PdfReader(pdf_file)
        
        text = ""
        for page_num in range(len(pdf_reader.pages)):
            page = pdf_reader.pages[page_num]
            text += page.extract_text()
        
        # Clean up text
        text = re.sub(r'\s+', ' ', text)  # Replace multiple spaces/newlines with single space
        text = text.strip()
        
        logger.info(f"Successfully extracted {len(text)} characters from PDF")
        return text
        
    except Exception as e:
        logger.error(f"Error extracting text from PDF: {str(e)}")
        return None


def extract_text_from_docx(docx_file) -> Optional[str]:
    """
    Extract text from DOCX file
    
    Args:
        docx_file: DOCX file object
        
    Returns:
        Extracted text as string or None if failed
    """
    try:
        # Reset file pointer to beginning
        docx_file.seek(0)
        
        # Create DOCX document object
        doc = docx.Document(docx_file)
        
        # Extract text from all paragraphs
        text = []
        for paragraph in doc.paragraphs:
            if paragraph.text.strip():
                text.append(paragraph.text.strip())
        
        # Extract text from tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        text.append(cell.text.strip())
        
        # Join all text
        full_text = ' '.join(text)
        
        # Clean up text
        full_text = re.sub(r'\s+', ' ', full_text)
        full_text = full_text.strip()
        
        logger.info(f"Successfully extracted {len(full_text)} characters from DOCX")
        return full_text
        
    except Exception as e:
        logger.error(f"Error extracting text from DOCX: {str(e)}")
        return None


def extract_text_from_file(file) -> Optional[str]:
    """
    Extract text from resume file based on its extension
    
    Args:
        file: Uploaded file object
        
    Returns:
        Extracted text or None if failed
    """
    file_name = file.name.lower()
    
    if file_name.endswith('.pdf'):
        return extract_text_from_pdf(file)
    elif file_name.endswith('.docx'):
        return extract_text_from_docx(file)
    else:
        logger.error(f"Unsupported file format: {file_name}")
        return None


def parse_contact_info(text: str) -> dict:
    """
    Parse contact information from text using regex
    
    Args:
        text: Resume text
        
    Returns:
        Dictionary with contact info
    """
    contact = {
        'email': None,
        'phone': None,
        'linkedin': None
    }
    
    # Email pattern
    email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    emails = re.findall(email_pattern, text)
    if emails:
        contact['email'] = emails[0]
    
    # Phone pattern (simplified)
    phone_pattern = r'[\+\(]?[1-9][0-9 .\-\(\)]{8,}[0-9]'
    phones = re.findall(phone_pattern, text)
    if phones:
        contact['phone'] = phones[0].strip()
    
    # LinkedIn pattern
    linkedin_pattern = r'(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[a-zA-Z0-9\/\-]+'
    linkedin = re.findall(linkedin_pattern, text, re.IGNORECASE)
    if linkedin:
        contact['linkedin'] = linkedin[0]
    
    return contact