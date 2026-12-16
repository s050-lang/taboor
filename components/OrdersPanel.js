async function setStatus(id, status) {
    setBusyId(id);
    setError('');
    const payload = status === 'preparing' ? { status, accepted_at: new Date().toISOString() } : { status };
    const { error } = await supabase.from('orders').update(payload).eq('id', id);
    if (error) setError('تعذّر تحديث حالة الطلب.');
    else setOrders((list) => list.map((o) => (o.id === id ? { ...o, ...payload } : o)));
    setBusyId(null);
  }
