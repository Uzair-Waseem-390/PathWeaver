from django.core.management.base import BaseCommand
from django.utils import timezone
import logging
from jobs.tasks import run_all_scrapers, run_job_analysis
from jobs.selectors import ScraperLogSelector, AnalysisLogSelector

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Check and run job tasks if 24 hours have passed'
    
    def handle(self, *args, **options):
        self.stdout.write('Checking if job tasks should run...')
        
        # Check and run scrapers if needed
        if ScraperLogSelector.should_run_scraper('joinrise', hours=24):
            self.stdout.write('Running JoinRise scraper...')
            run_all_scrapers.delay()
        else:
            self.stdout.write('JoinRise scraper skipped - last run was less than 24 hours ago')
        
        # Check and run analysis if needed
        if AnalysisLogSelector.should_run_analysis(hours=24):
            self.stdout.write('Running job analysis...')
            run_job_analysis.delay()
        else:
            self.stdout.write('Job analysis skipped - last run was less than 24 hours ago')