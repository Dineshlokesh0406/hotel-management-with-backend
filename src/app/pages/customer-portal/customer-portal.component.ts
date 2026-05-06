import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MockHotelService } from '../../core/mock-hotel.service';
import { Booking, Complaint, Room } from '../../core/models';
import {
  afterDateValidator,
  expiryDateValidator,
  futureOrTodayValidator,
  indianPhoneValidator,
  lettersAndSpacesValidator,
  maxStayDurationValidator,
  positiveAmountValidator,
  trimmedRequiredValidator
} from '../../core/validators';

@Component({
  selector: 'app-customer-portal',
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './customer-portal.component.html',
  styleUrl: './customer-portal.component.css'
})
export class CustomerPortalComponent {
  private readonly fb = inject(FormBuilder);
  readonly hotel = inject(MockHotelService);
  private readonly router = inject(Router);

  readonly currentUser = this.hotel.currentUser;
  readonly allComplaints = computed(() =>
    this.hotel.complaints().filter((complaint) => complaint.userId === this.currentUser()?.userId)
  );
  readonly customerBookings = computed(() =>
    this.hotel.bookings().filter((booking) => booking.userId === this.currentUser()?.userId)
  );

  activeSection: 'dashboard' | 'search' | 'bookings' | 'complaints' | 'profile' = 'dashboard';
  searchResults: Room[] = [];
  searchPerformed = false;
  selectedRoom: Room | null = null;
  bookingMessage = '';
  complaintMessage = '';
  profileMessage = '';
  editingBookingId: string | null = null;
  selectedComplaint: Complaint | null = null;
  sortMode: 'low' | 'high' | 'availability' = 'low';
  priceFilter = 'all';
  amenityFilter = '';
  sizeFilter = 'all';

  readonly searchForm = this.fb.nonNullable.group({
    checkIn: ['', [Validators.required, futureOrTodayValidator()]],
    checkOut: ['', [Validators.required, afterDateValidator('checkIn'), maxStayDurationValidator('checkIn', 14)]],
    adults: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
    children: [0, [Validators.required, Validators.min(0), Validators.max(5)]],
    roomType: ['', Validators.required]
  });

  readonly bookingForm = this.fb.nonNullable.group({
    paymentMethod: ['', Validators.required],
    specialRequests: ['']
  });

  readonly paymentForm = this.fb.nonNullable.group({
    cardholderName: ['', [Validators.required, trimmedRequiredValidator(), Validators.minLength(3), Validators.maxLength(50), lettersAndSpacesValidator()]],
    cardNumber: ['', [Validators.required, Validators.pattern(/^\d{16}$/)]],
    expiryDate: ['', [Validators.required, expiryDateValidator()]],
    cvv: ['', [Validators.required, Validators.pattern(/^\d{3}$/)]],
    billingAddress: ['', [Validators.minLength(5)]]
  });

  readonly complaintForm = this.fb.nonNullable.group({
    category: ['', Validators.required],
    bookingId: [''],
    title: ['', [Validators.required, trimmedRequiredValidator(), Validators.minLength(10), Validators.maxLength(100)]],
    description: ['', [Validators.required, trimmedRequiredValidator(), Validators.minLength(20), Validators.maxLength(500)]],
    contactPreference: ['Email', Validators.required]
  });

  readonly profileForm = this.fb.nonNullable.group({
    userId: [{ value: '', disabled: true }],
    name: ['', [Validators.required, trimmedRequiredValidator(), Validators.minLength(3), Validators.maxLength(50), lettersAndSpacesValidator()]],
    email: ['', [Validators.required, trimmedRequiredValidator(), Validators.email]],
    countryCode: ['+91', Validators.required],
    mobile: ['', [Validators.required, indianPhoneValidator()]],
    address: ['', [Validators.maxLength(100)]]
  });

  readonly modifyForm = this.fb.nonNullable.group({
    checkIn: ['', [Validators.required, futureOrTodayValidator()]],
    checkOut: ['', [Validators.required, afterDateValidator('checkIn'), maxStayDurationValidator('checkIn', 14)]],
    adults: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
    children: [0, [Validators.required, Validators.min(0), Validators.max(5)]],
    roomType: ['', Validators.required]
  });

  readonly amountForm = this.fb.nonNullable.group({
    amount: [1, [Validators.required, positiveAmountValidator()]]
  });

  constructor() {
    if (!this.hotel.ensureRoleSession('customer')) {
      this.router.navigate(['/login']);
      return;
    }
    this.syncProfileForm();
    void this.initialize();
    this.searchForm.controls.checkIn.valueChanges.subscribe(() => {
      this.searchForm.controls.checkOut.updateValueAndValidity();
    });
    this.modifyForm.controls.checkIn.valueChanges.subscribe(() => {
      this.modifyForm.controls.checkOut.updateValueAndValidity();
    });
  }

  get upcomingBookings(): Booking[] {
    const today = new Date().toISOString().slice(0, 10);
    return this.customerBookings().filter((booking) => booking.checkOut >= today && booking.status !== 'Canceled');
  }

  get pastBookings(): Booking[] {
    const today = new Date().toISOString().slice(0, 10);
    return this.customerBookings().filter((booking) => booking.checkOut < today || booking.status === 'Canceled');
  }

  get filteredResults(): Room[] {
    return [...this.searchResults]
      .filter((room) => (this.priceFilter === 'all' ? true : this.priceFilter === 'lt5000' ? room.price < 5000 : room.price >= 5000))
      .filter((room) => (this.amenityFilter ? room.amenities.includes(this.amenityFilter) : true))
      .filter((room) => (this.sizeFilter === 'all' ? true : this.sizeFilter === 'large' ? room.size >= 400 : room.size < 400))
      .sort((left, right) => {
        if (this.sortMode === 'low') {
          return left.price - right.price;
        }
        if (this.sortMode === 'high') {
          return right.price - left.price;
        }
        return Number(right.available) - Number(left.available);
      });
  }

  setSection(section: 'dashboard' | 'search' | 'bookings' | 'complaints' | 'profile'): void {
    this.activeSection = section;
    this.bookingMessage = '';
    this.complaintMessage = '';
    this.profileMessage = '';
  }

  async searchRooms(): Promise<void> {
    if (this.searchForm.invalid) {
      this.searchForm.markAllAsTouched();
      return;
    }
    this.searchPerformed = true;
    this.selectedRoom = null;
    this.bookingMessage = '';
    try {
      this.searchResults = await this.hotel.searchRooms(this.searchForm.getRawValue());
    } catch (error) {
      this.bookingMessage = error instanceof Error ? error.message : 'Unable to search rooms.';
      this.searchResults = [];
    }
  }

  startBooking(room: Room): void {
    this.selectedRoom = room;
    this.bookingMessage = '';
    this.bookingForm.reset({ paymentMethod: '', specialRequests: '' });
    this.paymentForm.reset({
      cardholderName: '',
      cardNumber: '',
      expiryDate: '',
      cvv: '',
      billingAddress: ''
    });
    this.amountForm.reset({ amount: this.totalForSelectedRoom() });
  }

  async submitPayment(): Promise<void> {
    if (!this.selectedRoom) {
      return;
    }
    if (this.bookingForm.invalid || this.paymentForm.invalid || this.amountForm.invalid) {
      this.bookingForm.markAllAsTouched();
      this.paymentForm.markAllAsTouched();
      this.amountForm.markAllAsTouched();
      return;
    }
    const search = this.searchForm.getRawValue();
    const bookingResult = await this.hotel.createBooking({
      room: this.selectedRoom,
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      adults: search.adults,
      children: search.children,
      paymentMethod: this.bookingForm.controls.paymentMethod.value.trim(),
      specialRequests: this.bookingForm.controls.specialRequests.value.trim()
    });
    this.bookingMessage = bookingResult.success && bookingResult.booking
      ? `Payment successful! Your booking is confirmed. Booking ID: ${bookingResult.booking.bookingId}, Transaction ID: ${bookingResult.booking.transactionId}.`
      : bookingResult.message || 'Transaction failed. Please check your details and try again.';
    if (bookingResult.success) {
      this.activeSection = 'bookings';
      this.selectedRoom = null;
    }
  }

  startModify(booking: Booking): void {
    this.editingBookingId = booking.bookingId;
    this.modifyForm.reset({
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      adults: booking.adults,
      children: booking.children,
      roomType: booking.roomType
    });
  }

  async saveModification(): Promise<void> {
    if (!this.editingBookingId) {
      return;
    }
    if (this.modifyForm.invalid) {
      this.modifyForm.markAllAsTouched();
      return;
    }
    const room = this.hotel.rooms().find((item) => item.roomType === this.modifyForm.controls.roomType.value);
    if (!room) {
      this.bookingMessage = 'The selected room type is fully booked for these dates. Please choose another option.';
      return;
    }
    try {
      const response = await this.hotel.updateBooking(this.editingBookingId, {
        checkIn: this.modifyForm.controls.checkIn.value,
        checkOut: this.modifyForm.controls.checkOut.value,
        adults: this.modifyForm.controls.adults.value,
        children: this.modifyForm.controls.children.value,
        roomType: room.roomType,
        roomNumber: room.roomNumber,
        roomId: room.id
      });
      this.bookingMessage = response.message;
      this.editingBookingId = null;
    } catch (error) {
      this.bookingMessage = error instanceof Error ? error.message : 'Unable to modify booking.';
    }
  }

  async cancelBooking(booking: Booking): Promise<void> {
    try {
      const result = await this.hotel.cancelBooking(booking.bookingId);
      this.bookingMessage = result.message;
    } catch (error) {
      this.bookingMessage = error instanceof Error ? error.message : 'Unable to cancel booking.';
    }
  }

  async submitComplaint(): Promise<void> {
    if (this.complaintForm.invalid) {
      this.complaintForm.markAllAsTouched();
      return;
    }
    const user = this.currentUser();
    if (!user) {
      return;
    }
    const formValue = this.complaintForm.getRawValue();
    try {
      const complaint = await this.hotel.createComplaint({
        userId: user.userId,
        bookingId: formValue.bookingId || 'N/A',
        category: formValue.category,
        title: formValue.title.trim(),
        description: formValue.description.trim(),
        contactPreference: formValue.contactPreference as 'Call' | 'Email'
      });
      this.selectedComplaint = complaint;
      this.complaintMessage = `Your complaint has been successfully submitted. Complaint ID: ${complaint.complaintId}. Our support team will get back to you soon.`;
      this.complaintForm.reset({
        category: '',
        bookingId: '',
        title: '',
        description: '',
        contactPreference: 'Email'
      });
    } catch (error) {
      this.complaintMessage = error instanceof Error ? error.message : 'Unable to submit complaint.';
    }
  }

  openComplaint(complaint: Complaint): void {
    this.selectedComplaint = complaint;
  }

  async updateComplaintStatus(status: 'Closed' | 'Open'): Promise<void> {
    if (!this.selectedComplaint) {
      return;
    }
    await this.hotel.updateComplaint(this.selectedComplaint.complaintId, { status });
    this.selectedComplaint = this.hotel.complaints().find((complaint) => complaint.complaintId === this.selectedComplaint?.complaintId) ?? { ...this.selectedComplaint, status };
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const raw = this.profileForm.getRawValue();
    try {
      const response = await this.hotel.updateProfile({
        name: raw.name.trim(),
        email: raw.email.trim().toLowerCase(),
        countryCode: raw.countryCode,
        mobile: raw.mobile.trim(),
        address: raw.address.trim()
      });
      this.profileMessage = response.message;
      this.syncProfileForm();
    } catch (error) {
      this.profileMessage = error instanceof Error ? error.message : 'Unable to update profile.';
    }
  }

  logout(): void {
    this.hotel.logout();
    this.router.navigate(['/login']);
  }

  normalizeDigits(controlName: 'cardNumber' | 'cvv', max: number): void {
    const control = this.paymentForm.controls[controlName];
    const normalized = control.value.replace(/\D/g, '').slice(0, max);
    if (normalized !== control.value) {
      control.setValue(normalized);
    }
  }

  normalizeExpiry(): void {
    const control = this.paymentForm.controls.expiryDate;
    const digits = control.value.replace(/\D/g, '').slice(0, 4);
    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    if (formatted !== control.value) {
      control.setValue(formatted);
    }
  }

  nightsForSelectedRoom(): number {
    const raw = this.searchForm.getRawValue();
    if (!raw.checkIn || !raw.checkOut) {
      return 0;
    }
    const diff = new Date(raw.checkOut).getTime() - new Date(raw.checkIn).getTime();
    return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)));
  }

  totalForSelectedRoom(): number {
    return this.selectedRoom ? Math.round(this.selectedRoom.price * this.nightsForSelectedRoom() * 1.12) : 0;
  }

  private syncProfileForm(): void {
    const user = this.currentUser();
    if (!user) {
      return;
    }
    this.profileForm.reset({
      userId: user.userId,
      name: user.name,
      email: user.email,
      countryCode: user.countryCode,
      mobile: user.mobile,
      address: user.address
    });
  }

  private async initialize(): Promise<void> {
    try {
      await this.hotel.loadCustomerData();
      this.syncProfileForm();
    } catch {
      this.router.navigate(['/login']);
    }
  }
}
