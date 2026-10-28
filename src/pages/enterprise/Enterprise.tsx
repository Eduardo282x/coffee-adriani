import { TableComponent } from '@/components/table/TableComponent';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { DateRangePicker } from '@/components/datepicker/DateRangePicker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Filter } from '@/components/table/Filter';
import { DialogComponent } from '@/components/dialog/DialogComponent';
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { enterpriseColumns, enterpriseDetailColumns, enterprisePaymentColumns } from './enterprise.data';
import { EnterpriseForm } from './EnterpriseForm';
import { EntryPaymentForm } from './EntryPaymentForm';
import { useEnterpriseEntries } from '@/hooks/enterprise-entries.hook';
import { IInventoryEntry, CreateInventoryEntryForm, EntryPaymentForm as EntryPaymentFormType, EntryPaymentsResponse, IInventoryEntryPayment } from '@/interfaces/inventory.interface';
import { productStore } from '@/store/productStore';
import { useSuppliers } from '@/hooks/supplier.hook';
import { useOptimizedPayments } from '@/hooks/payment.hook';
import { getEntryPayments } from '@/services/inventory.service';
import { Snackbar } from '@/components/snackbar/Snackbar';
import { Skeleton } from '@/components/ui/skeleton';
import toast from 'react-hot-toast';
import { DolarComponents } from '@/components/dolar/DolarComponents';
import { formatOnlyNumberWithDots } from '@/hooks/formaters';
import { enterpriseFilterStore } from '@/store/enterpriseFilterStore';
import { FilterBadges } from './FilterBadges';

export const Enterprise = () => {
    const [openDialog, setOpenDialog] = useState<boolean>(false);
    const [openDeleteDialog, setOpenDeleteDialog] = useState<boolean>(false);
    const [openDeletePaymentDialog, setOpenDeletePaymentDialog] = useState<boolean>(false);
    const [openPaymentDialog, setOpenPaymentDialog] = useState<boolean>(false);
    const [openPaymentsListDialog, setOpenPaymentsListDialog] = useState<boolean>(false);
    const [entrySelected, setEntrySelected] = useState<IInventoryEntry | null>(null);
    const [entryPaymentSelected, setEntryPaymentSelected] = useState<IInventoryEntryPayment | null>(null);
    const [entryPayments, setEntryPayments] = useState<EntryPaymentsResponse | null>(null);
    const [pageSize, setPageSize] = useState<number>(50);

    const search = enterpriseFilterStore((state) => state.search);
    const supplierId = enterpriseFilterStore((state) => state.supplierId);
    const dateStart = enterpriseFilterStore((state) => state.dateStart);
    const setDateStart = enterpriseFilterStore((state) => state.setDateStart);

    const { products, productOptions } = productStore((state) => state);
    const getProductsApi = productStore((state) => state.getProductsApi);

    const { suppliers } = useSuppliers();
    const { paymentAccounts } = useOptimizedPayments({ pageSize: 50 });

    const {
        entries,
        pagination,
        isLoading,
        isLoadingStatistics,
        statistics,
        isMutating,
        createEntry,
        updateEntry,
        removeEntry,
        deletePayment,
        updatePayment,
        applyDateFilter,
        handleChangeSearch,
        handleChangeSupplier,
        refetch,
    } = useEnterpriseEntries({ pageSize, useGlobalFilters: true });

    useEffect(() => {
        if (!products || products.products.length == 0) {
            getProductsApi();
        }
    }, [products, getProductsApi])

    useEffect(() => {
        if (dateStart?.from && dateStart?.to) {
            applyDateFilter({
                startDate: dateStart.from,
                endDate: dateStart.to
            });
        } else {
            applyDateFilter(null);
        }
    }, [dateStart?.from, dateStart?.to, applyDateFilter]);

    const getActions = async (action: string, data: IInventoryEntry) => {
        if (action === 'Ver Pagos') {
            setEntrySelected(data);
            const payments = await getEntryPayments(data.id);
            setEntryPayments(payments);
            setTimeout(() => setOpenPaymentsListDialog(true), 0);
        }
        if (action === 'Agregar Pago') {
            if (Number(data.remaining) <= 0) {
                toast.custom(<Snackbar success={false} message={"Esta entrada ya está completamente pagada"} />, {
                    duration: 1500,
                    position: 'bottom-center'
                });
                return;
            }
            setEntrySelected(data);
            setTimeout(() => setOpenPaymentDialog(true), 0);
        }
        if (action === 'Editar Factura') {
            setEntrySelected(data);
            setTimeout(() => setOpenDialog(true), 0);
        }
        if (action === 'Eliminar Factura') {
            if (data.payments && data.payments.length > 0) {
                toast.custom(<Snackbar success={false} message={"No se puede eliminar una factura con pagos asociados. Elimine primero los pagos."} />, {
                    duration: 2500,
                    position: 'bottom-center'
                });
                return;
            }
            setEntrySelected(data);
            setTimeout(() => setOpenDeleteDialog(true), 0);
        }
    };

    const getActionPayments = async (action: string, data: IInventoryEntryPayment) => {
        if (action === 'Editar') {
            setEntryPaymentSelected(data);
            setOpenPaymentsListDialog(false);
            setTimeout(() => setOpenPaymentDialog(true), 0);
        }
        if (action === 'Eliminar') {
            setEntryPaymentSelected(data);
            setTimeout(() => setOpenDeletePaymentDialog(true), 0);
        }
    };

    const handleNewEntry = () => {
        setEntrySelected(null);
        setTimeout(() => setOpenDialog(true), 0);
    };

    const handleSubmit = async (data: CreateInventoryEntryForm) => {
        try {
            if (entrySelected) {
                await updateEntry(entrySelected.id, data);
            } else {
                await createEntry(data);
            }
            setOpenDialog(false);
            setEntrySelected(null);
        } catch (error) {
            console.error('Error al guardar entrada:', error);
        }
    };

    const handleDelete = async () => {
        if (!entrySelected) return;

        try {
            const response = await removeEntry(entrySelected.id);

            if (!response || response.success === false) {
                return;
            }

            setOpenDeleteDialog(false);
            setOpenPaymentsListDialog(false);
            setEntrySelected(null);
        } catch {
            // El interceptor ya notificó el error; el diálogo queda abierto.
        }
    };

    const handleDeletePayment = async () => {
        if (!entryPaymentSelected) return;

        try {
            await deletePayment(entryPaymentSelected.payment.id);
            setOpenDeletePaymentDialog(false);
            setEntryPaymentSelected(null);
        } catch {
            // El interceptor ya notificó el error; el diálogo queda abierto.
        }
    };

    const handlePaymentSubmit = async (data: EntryPaymentFormType) => {
        try {
            if (entryPaymentSelected) {
                await updatePayment(entryPaymentSelected.payment.id, data);
            } else {
                const { createEntryPayment } = await import('@/services/inventory.service');
                await createEntryPayment(data);
            }
            setOpenPaymentDialog(false);
            setEntrySelected(null);
            setEntryPaymentSelected(null);
            await refetch();
        } catch (error) {
            console.error('Error al guardar pago:', error);
        }
    };

    return (
        <div className="flex h-full flex-col">
            <header className="flex bg-[#6f4e37] h-14 lg:h-15 items-center gap-4 text-white px-6">
                <SidebarTrigger />
                <div className="flex-1">
                    <h1 className="text-lg font-semibold">Entradas de Inventario</h1>
                </div>

                <div className="flex items-center gap-4">
                    <DolarComponents />

                    <Button onClick={handleNewEntry} disabled={isMutating}>
                        <Plus className="mr-2 h-4 w-4" />
                        Registrar Entrada
                    </Button>
                </div>
            </header>

            <div className="w-full h-3 bg-[#6f4e37] border-b"></div>

            <main className="flex-1 min-h-0 overflow-y-auto p-4 md:px-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold tracking-tight text-[#6f4e37]">
                        Gestión de Entradas de Inventario
                    </h2>

                    <div className="flex items-end gap-2">
                        <DateRangePicker
                            setDatePicker={setDateStart}
                            datePicker={dateStart}
                            label={'Rango de Fecha'}
                        />
                        <div>
                            <Label className="mb-2">Proveedor</Label>
                            <Select
                                value={supplierId || ''}
                                onValueChange={(value) => handleChangeSupplier(value)}
                            >
                                <SelectTrigger className="w-56">
                                    <SelectValue placeholder="Todos los proveedores" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="">Todos los proveedores</SelectItem>
                                    {suppliers.map((supplier) => (
                                        <SelectItem key={supplier.id} value={supplier.id.toString()}>
                                            {supplier.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="w-60">
                            <Label className="mb-2">Buscar</Label>
                            <Filter
                                dataBase={entries}
                                columns={enterpriseColumns}
                                setDataFilter={() => { }}
                                setSearch={handleChangeSearch}
                                filterInvoices={false}
                                initialValue={search}
                            />
                        </div>
                    </div>
                </div>

                <div className=''>
                    <div className="flex justify-end">
                        <FilterBadges />
                    </div>

                    <div className='w-full flex items-center justify-between my-2'>
                        <div className="flex items-center justify-start gap-2">
                            {isLoadingStatistics ? (
                                <>
                                    <Skeleton className="h-6 w-40" />
                                    <Skeleton className="h-6 w-40" />
                                    <Skeleton className="h-6 w-40" />
                                </>
                            ) : statistics && (
                                <>
                                    <p className=''>
                                        <span className='font-semibold'>Facturas:</span> {statistics.totals.totalInvoices}
                                    </p>
                                    <p className=''>
                                        <span className='font-semibold'>Total Bultos (Entrada):</span> {formatOnlyNumberWithDots(statistics.totals.totalBultos)}
                                    </p>
                                    <p className=''>
                                        <span className='font-semibold'>Bultos Pendientes:</span> {formatOnlyNumberWithDots(statistics.totals.totalPendingBultos)}
                                    </p>
                                </>
                            )}
                        </div>

                        <div className='flex items-center justify-start gap-2'>
                            {isLoadingStatistics ? (
                                <>
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-32" />
                                </>
                            ) : statistics && (
                                <>
                                    <p className=''>
                                        <span className='font-semibold'>Total:</span> {formatOnlyNumberWithDots(statistics.totals.totalAmount)} $
                                    </p>
                                    <p className='text-green-600'>
                                        <span className='font-semibold'>Pagado:</span> {formatOnlyNumberWithDots(statistics.totals.totalPaid)} $
                                    </p>
                                    <p className='text-red-600'>
                                        <span className='font-semibold '>Pendiente:</span> {formatOnlyNumberWithDots(statistics.totals.totalPending)} $
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    <TableComponent
                        loading={isLoading}
                        columns={enterpriseColumns}
                        dataBase={entries}
                        totalElements={pagination?.totalCount || 0}
                        pageSize={pageSize}
                        onPageSizeChange={setPageSize}
                        action={getActions}
                        isExpansible={true}
                        renderRow={
                            (entry) => (
                                <div className="space-y-4">
                                    <TableComponent
                                        dataBase={entry.details}
                                        columns={enterpriseDetailColumns}>
                                    </TableComponent>
                                    {/* {entry.payments && entry.payments.length > 0 && (
                                        <div>
                                            <h4 className="font-semibold mb-2 px-4">Pagos Asociados</h4>
                                            <TableComponent
                                                dataBase={entry.payments}
                                                columns={enterprisePaymentColumns}>
                                            </TableComponent>
                                        </div>
                                    )} */}
                                </div>
                            )
                        }
                    />
                </div>
            </main>

            {openDialog && (
                <DialogComponent
                    open={openDialog}
                    setOpen={setOpenDialog}
                    className="w-200"
                    label2="Registrar Entrada de Inventario"
                    label1="Actualizar Entrada de Inventario"
                    isEdit={entrySelected ? true : false}
                >
                    <EnterpriseForm
                        productOptions={productOptions}
                        products={products.products}
                        suppliers={suppliers}
                        onSubmit={handleSubmit}
                        data={entrySelected}
                    />
                </DialogComponent>
            )}

            {openPaymentDialog && entrySelected && (
                <DialogComponent
                    open={openPaymentDialog}
                    setOpen={setOpenPaymentDialog}
                    className="w-160"
                    label2={entryPaymentSelected ? "Actualizar Pago" : "Registrar Pago"}
                    label1={entryPaymentSelected ? "Actualizar Pago" : "Registrar Pago"}
                    isEdit={!!entryPaymentSelected}
                >
                    <EntryPaymentForm
                        entry={entrySelected}
                        accounts={paymentAccounts}
                        onSubmit={handlePaymentSubmit}
                        onCancel={() => {
                            setOpenPaymentDialog(false);
                            setEntryPaymentSelected(null);
                        }}
                        paymentToEdit={entryPaymentSelected}
                    />
                </DialogComponent>
            )}

            {openPaymentsListDialog && entrySelected && (
                <DialogComponent
                    open={openPaymentsListDialog}
                    setOpen={setOpenPaymentsListDialog}
                    className="w-200"
                    label2="Pagos de la Entrada"
                    label1="Pagos de la Entrada"
                    isEdit={true}
                >
                    <div className="space-y-4">
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="grid grid-cols-3 gap-4 text-sm">
                                <div>
                                    <span className="text-gray-500">Total:</span>
                                    <p className="font-semibold">$ {entryPayments?.totalAmount || '0.00'}</p>
                                </div>
                                <div>
                                    <span className="text-gray-500">Pagado:</span>
                                    <p className="font-semibold text-green-600">$ {entryPayments?.totalPaid || '0.00'}</p>
                                </div>
                                <div>
                                    <span className="text-gray-500">Pendiente:</span>
                                    <p className="font-semibold text-red-600">$ {entryPayments?.remaining || '0.00'}</p>
                                </div>
                            </div>
                        </div>
                        {entryPayments?.payments && entryPayments.payments.length > 0 ? (
                            <TableComponent
                                dataBase={entryPayments.payments}
                                columns={enterprisePaymentColumns}
                                action={getActionPayments}>
                            </TableComponent>
                        ) : (
                            <p className="text-center text-gray-500 py-4">No hay pagos registrados</p>
                        )}
                    </div>
                </DialogComponent>
            )}

            {openDeleteDialog && (
                <DialogComponent
                    open={openDeleteDialog}
                    setOpen={setOpenDeleteDialog}
                    className="w-md"
                    label2=""
                    label1={`¿Deseas eliminar la factura ${entrySelected?.controlNumber ? `N° ${entrySelected.controlNumber}` : ''}?`}
                    isEdit={true}
                >
                    <p className="text-center text-sm text-gray-500 mt-2">
                        Se revertirá el stock de los productos de esta factura. Esta acción no se puede deshacer.
                    </p>
                    <div className="flex items-center justify-center gap-8 mt-5">
                        <Button
                            onClick={() => setOpenDeleteDialog(false)}
                            className="text-lg"
                            disabled={isMutating}
                        >
                            Cancelar
                        </Button>
                        <Button
                            onClick={handleDelete}
                            className="text-lg bg-red-500 hover:bg-red-800 text-white"
                            disabled={isMutating}
                        >
                            {isMutating ? 'Eliminando...' : 'Eliminar'}
                        </Button>
                    </div>
                </DialogComponent>
            )}

            {openDeletePaymentDialog && (
                <DialogComponent
                    open={openDeletePaymentDialog}
                    setOpen={setOpenDeletePaymentDialog}
                    className="w-md"
                    label2=""
                    label1="¿Deseas eliminar este pago?"
                    isEdit={true}
                >
                    <div className="flex items-center justify-center gap-8 mt-5">
                        <Button
                            onClick={() => setOpenDeletePaymentDialog(false)}
                            className="text-lg"
                            disabled={isMutating}
                        >
                            Cancelar
                        </Button>
                        <Button
                            onClick={handleDeletePayment}
                            className="text-lg bg-red-500 hover:bg-red-800 text-white"
                            disabled={isMutating}
                        >
                            {isMutating ? 'Eliminando...' : 'Eliminar'}
                        </Button>
                    </div>
                </DialogComponent>
            )}
        </div>
    );
};
